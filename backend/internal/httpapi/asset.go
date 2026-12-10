package httpapi

import (
	"fmt"
	"net/http"
	"os"
	"strings"

	"github.com/paulushcgcj/meshstudio/backend/internal/convert"
	"github.com/paulushcgcj/meshstudio/backend/internal/library"
)

// contentType maps the format enum onto wire types. Binary mesh formats get
// identity encoding and the contract's model/* types; text formats carry
// their charset.
func contentType(format string) string {
	switch format {
	case "stl":
		return "model/stl"
	case "3mf":
		return "model/3mf"
	case "glb":
		return "model/gltf-binary"
	case "gltf":
		return "model/gltf+json"
	case "obj":
		return "model/obj"
	case "step":
		return "application/step"
	case "png":
		return "image/png"
	case "jpg":
		return "image/jpeg"
	case "gif":
		return "image/gif"
	case "webp":
		return "image/webp"
	case "md":
		return "text/markdown; charset=utf-8"
	case "txt":
		return "text/plain; charset=utf-8"
	case "zip":
		return "application/zip"
	default: // chitubox, lys, unknown: opaque binaries
		return "application/octet-stream"
	}
}

func (s *server) handleAsset(w http.ResponseWriter, r *http.Request) {
	if err := checkParams(r, "path", "file"); err != nil {
		s.writeError(w, err, "", "")
		return
	}
	rel, err := requirePath(r)
	if err != nil {
		s.writeError(w, err, "", "")
		return
	}
	file := r.URL.Query().Get("file")
	if strings.TrimSpace(file) == "" {
		s.writeError(w, invalidQueryf(`query parameter "file" is required`), "", "")
		return
	}
	f, st, err := s.repo.Asset(r.Context(), rel, file)
	if err != nil {
		s.writeError(w, err, "asset_not_found", "Asset not found")
		return
	}
	defer f.Close()

	// Source formats a browser cannot parse are served as their cached
	// conversion (same URL, same ETag basis, transparent to the loader):
	// .blend -> GLB, .scad -> STL.
	format := library.Format(file)
	if format == "blend" || format == "scad" {
		srcAbs := f.Name()
		f.Close()

		var (
			conv          *convert.Converter
			convertedPath string
			err           error
		)
		switch format {
		case "blend":
			conv = s.blend
		case "scad":
			conv = s.scad
		}
		if conv == nil {
			writeProblem(w, http.StatusNotImplemented, "converter_unavailable", "Converter unavailable",
				sprintf("this server has no %s converter; see the configuration table in the backend README", format))
			return
		}
		if format == "blend" {
			convertedPath, err = conv.GLB(r.Context(), srcAbs, st.ModTime(), st.Size())
		} else {
			convertedPath, err = conv.STL(r.Context(), srcAbs, st.ModTime(), st.Size())
		}
		if err != nil {
			s.writeError(w, err, "", "")
			return
		}
		converted, err := os.Open(convertedPath)
		if err != nil {
			s.writeError(w, err, "", "")
			return
		}
		defer converted.Close()
		f = converted
		if cst, err := converted.Stat(); err == nil {
			st = cst
		}
	}

	etag := fmt.Sprintf(`"%x-%x"`, st.ModTime().UnixNano(), st.Size())
	w.Header().Set("ETag", etag)
	// Downgraded from the contract's immutable caching (its OQ-006 clause):
	// the NAS tree is mutated in place by hand and by the downloader, so
	// path→content is not stable enough to promise "immutable".
	w.Header().Set("Cache-Control", "private, max-age=300, must-revalidate")
	content := contentType(format)
	if format == "blend" {
		content = "model/gltf-binary"
	}
	if format == "scad" {
		content = "model/stl"
	}
	w.Header().Set("Content-Type", content)
	w.Header().Set("Accept-Ranges", "bytes")

	// ServeContent owns Range/If-Range/If-None-Match/HEAD semantics; the
	// guard rewrites only its plain-text 416 into problem+json.
	g := &rangeGuard{ResponseWriter: w}
	http.ServeContent(g, r, st.Name(), st.ModTime(), f)
	if g.blocked {
		h := w.Header()
		h.Del("Content-Type")
		h.Del("Content-Length")
		h.Del("X-Content-Type-Options")
		writeProblem(w, http.StatusRequestedRangeNotSatisfiable,
			"range_not_satisfiable", "Range not satisfiable",
			"the requested byte range cannot be served for this asset")
	}
}

// rangeGuard intercepts the 416 http.ServeContent writes for unsatisfiable
// ranges so the API can answer problem+json instead. Nothing reaches the
// underlying ResponseWriter until the guard lets it through, so headers set
// on the error path can still be rewritten.
type rangeGuard struct {
	http.ResponseWriter
	blocked bool
}

func (g *rangeGuard) WriteHeader(code int) {
	if code == http.StatusRequestedRangeNotSatisfiable {
		g.blocked = true
		return
	}
	g.ResponseWriter.WriteHeader(code)
}

func (g *rangeGuard) Write(b []byte) (int, error) {
	if g.blocked {
		return len(b), nil
	}
	return g.ResponseWriter.Write(b)
}
