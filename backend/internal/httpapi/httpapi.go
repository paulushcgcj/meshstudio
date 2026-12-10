package httpapi

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"log/slog"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/paulushcgcj/meshstudio/backend/internal/convert"
	"github.com/paulushcgcj/meshstudio/backend/internal/library"
)

// Version is the service version reported by the health endpoint.
const Version = "0.1.0"

func sprintf(format string, args ...any) string { return fmt.Sprintf(format, args...) }

type server struct {
	repo *library.Repo
	// blend converts .blend sources to cached GLBs; scad renders .scad
	// sources to cached STLs. Either nil disables that format and the asset
	// endpoint answers 501 for it.
	blend *convert.Converter
	scad  *convert.Converter
	log   *slog.Logger
}

// NewRouter wires the API. Routing uses the stdlib Go 1.22+ ServeMux with
// method patterns — no third-party router is needed for a GET-only surface.
//
// Addressing note: the contract's /projects/{designId}/... shape is not
// implementable as-is — the library survey proved folder names are not unique
// ids, and projects are addressed by root-relative paths that contain
// slashes, which cannot sit in front of a sub-resource in a ServeMux pattern
// (a trailing wildcard must end the pattern). Project resources therefore
// take the path as a query parameter: /api/v1/project/files?path=Animes/....
func NewRouter(repo *library.Repo, blend, scad *convert.Converter, corsOrigin string, log *slog.Logger) http.Handler {
	s := &server{repo: repo, blend: blend, scad: scad, log: log}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/v1/health", s.handleHealth)
	mux.HandleFunc("GET /api/v1/folders", s.handleFolders)
	mux.HandleFunc("GET /api/v1/project", s.handleProject)
	mux.HandleFunc("GET /api/v1/project/meta", s.handleMeta)
	mux.HandleFunc("GET /api/v1/project/files", s.handleFiles)
	mux.HandleFunc("GET /api/v1/project/info", s.handleInfo)
	mux.HandleFunc("GET /api/v1/project/assembly", s.handleAssembly)
	mux.HandleFunc("GET /api/v1/project/asset", s.handleAsset)
	mux.HandleFunc("GET /api/v1/search", s.handleSearch)
	// Catch-all so every unknown /api/v1 URL still answers problem+json
	// instead of the ServeMux's plain-text 404.
	mux.HandleFunc("/api/v1/", s.handleUnknown)

	var h http.Handler = mux
	h = requestLog(h, log)
	if corsOrigin != "" {
		h = cors(h, corsOrigin)
	}
	return h
}

func (s *server) handleUnknown(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet, http.MethodHead, http.MethodOptions:
		writeProblem(w, http.StatusNotFound, "not_found", "Not found", "no endpoint at "+r.URL.Path)
	default:
		w.Header().Set("Allow", "GET, HEAD, OPTIONS")
		writeProblem(w, http.StatusMethodNotAllowed, "method_not_allowed", "Method not allowed", "v1 exposes GET only")
	}
}

func (s *server) handleHealth(w http.ResponseWriter, r *http.Request) {
	folders, err := s.repo.TopLevelCount(r.Context())
	if err != nil {
		s.writeError(w, err, "library_unavailable", "Library unavailable")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	if err := writeJSON(w, http.StatusOK, map[string]any{
		"status":    "ok",
		"version":   Version,
		"modelRoot": s.repo.Root(),
		// The contract's "projects" count would require the forbidden
		// full-tree walk; the survey overrides it with a one-readdir figure.
		"folders": folders,
	}); err != nil {
		s.writeError(w, err, "", "")
	}
}

func (s *server) handleFolders(w http.ResponseWriter, r *http.Request) {
	if err := checkParams(r, "path", "depth"); err != nil {
		s.writeError(w, err, "", "")
		return
	}
	var all bool
	switch depth := r.URL.Query().Get("depth"); depth {
	case "", "1":
	case "all":
		all = true
	default:
		s.writeError(w, invalidQueryf("depth must be 1 or all, got %q", depth), "", "")
		return
	}
	node, err := s.repo.Folder(r.Context(), r.URL.Query().Get("path"), all)
	if err != nil {
		s.writeError(w, err, "folder_not_found", "Folder not found")
		return
	}
	if err := writeJSONCached(w, r, node); err != nil {
		s.writeError(w, err, "", "")
	}
}

func (s *server) handleProject(w http.ResponseWriter, r *http.Request) {
	if err := checkParams(r, "path"); err != nil {
		s.writeError(w, err, "", "")
		return
	}
	rel, err := requirePath(r)
	if err != nil {
		s.writeError(w, err, "", "")
		return
	}
	summary, err := s.repo.Project(r.Context(), rel)
	if err != nil {
		s.writeError(w, err, "project_not_found", "Project not found")
		return
	}
	if err := writeJSON(w, http.StatusOK, summary); err != nil {
		s.writeError(w, err, "", "")
	}
}

func (s *server) handleMeta(w http.ResponseWriter, r *http.Request) {
	if err := checkParams(r, "path"); err != nil {
		s.writeError(w, err, "", "")
		return
	}
	rel, err := requirePath(r)
	if err != nil {
		s.writeError(w, err, "", "")
		return
	}
	meta, err := s.repo.Meta(r.Context(), rel)
	if err != nil {
		s.writeError(w, err, "project_not_found", "Project not found")
		return
	}
	if err := writeJSON(w, http.StatusOK, meta); err != nil {
		s.writeError(w, err, "", "")
	}
}

func (s *server) handleFiles(w http.ResponseWriter, r *http.Request) {
	if err := checkParams(r, "path", "kind", "limit", "cursor"); err != nil {
		s.writeError(w, err, "", "")
		return
	}
	rel, err := requirePath(r)
	if err != nil {
		s.writeError(w, err, "", "")
		return
	}
	limit := 200
	if raw := r.URL.Query().Get("limit"); raw != "" {
		v, err := strconv.Atoi(raw)
		if err != nil || v < 1 || v > 500 {
			s.writeError(w, invalidQueryf("limit must be an integer between 1 and 500, got %q", raw), "", "")
			return
		}
		limit = v
	}
	offset := 0
	if raw := r.URL.Query().Get("cursor"); raw != "" {
		v, err := strconv.Atoi(raw)
		if err != nil || v < 0 {
			s.writeError(w, invalidQueryf("cursor must be a non-negative integer, got %q", raw), "", "")
			return
		}
		offset = v
	}
	page, err := s.repo.FilesPage(r.Context(), rel, r.URL.Query().Get("kind"), offset, limit)
	if err != nil {
		s.writeError(w, err, "project_not_found", "Project not found")
		return
	}
	if err := writeJSON(w, http.StatusOK, page); err != nil {
		s.writeError(w, err, "", "")
	}
}

func (s *server) handleInfo(w http.ResponseWriter, r *http.Request) {
	if err := checkParams(r, "path", "doc"); err != nil {
		s.writeError(w, err, "", "")
		return
	}
	rel, err := requirePath(r)
	if err != nil {
		s.writeError(w, err, "", "")
		return
	}
	doc := r.URL.Query().Get("doc")
	if doc == "" {
		doc = "info"
	}
	data, err := s.repo.InfoDoc(r.Context(), rel, doc)
	if err != nil {
		s.writeError(w, err, "info_not_found", "Info not found")
		return
	}
	w.Header().Set("Content-Type", "text/markdown; charset=utf-8")
	w.Header().Set("Cache-Control", "private, max-age=30, must-revalidate")
	_, _ = w.Write(data)
}

func (s *server) handleAssembly(w http.ResponseWriter, r *http.Request) {
	if err := checkParams(r, "path"); err != nil {
		s.writeError(w, err, "", "")
		return
	}
	rel, err := requirePath(r)
	if err != nil {
		s.writeError(w, err, "", "")
		return
	}
	raw, err := s.repo.Assembly(r.Context(), rel)
	if err != nil {
		s.writeError(w, err, "assembly_not_found", "Assembly not found")
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	_, _ = w.Write(raw)
}

// handleSearch answers library-wide folder-name matches. Shape matches the
// files endpoint's bounded envelope (total is null: matching is a capped
// walk, never a promise about the whole tree).
func (s *server) handleSearch(w http.ResponseWriter, r *http.Request) {
	if err := checkParams(r, "q", "limit"); err != nil {
		s.writeError(w, err, "", "")
		return
	}
	limit := 0
	if raw := r.URL.Query().Get("limit"); raw != "" {
		v, err := strconv.Atoi(raw)
		if err != nil || v < 1 || v > 50 {
			s.writeError(w, invalidQueryf("limit must be an integer between 1 and 50, got %q", raw), "", "")
			return
		}
		limit = v
	}
	res, err := s.repo.Search(r.Context(), r.URL.Query().Get("q"), limit)
	if err != nil {
		s.writeError(w, err, "", "")
		return
	}
	writeJSON(w, http.StatusOK, res)
}

// writeError maps repository failures onto the contract's problem+json
// taxonomy. The notFound pair names the resource kind for bare
// fs.ErrNotExist, which the repository cannot know.
func (s *server) writeError(w http.ResponseWriter, err error, notFoundCode, notFoundTitle string) {
	var ae *apiError
	switch {
	case errors.As(err, &ae):
		writeProblem(w, ae.status, ae.code, ae.title, ae.detail)
	case errors.Is(err, library.ErrInvalidPath):
		writeProblem(w, http.StatusBadRequest, "invalid_path", "Invalid path",
			"the requested path leaves the library or contains a hidden component")
	case errors.Is(err, library.ErrInvalidQuery):
		writeProblem(w, http.StatusBadRequest, "invalid_query", "Invalid query parameter", err.Error())
	case errors.Is(err, library.ErrRootGone):
		writeProblem(w, http.StatusConflict, "library_unavailable", "Library unavailable",
			"the model library root is not available")
	case errors.Is(err, library.ErrNotProject):
		writeProblem(w, http.StatusNotFound, "project_not_found", "Project not found",
			"no project at the requested path")
	case errors.Is(err, library.ErrNoInfo):
		writeProblem(w, http.StatusNotFound, "info_not_found", "Info not found",
			"the project has no such document")
	case errors.Is(err, library.ErrNoAssembly):
		writeProblem(w, http.StatusNotFound, "assembly_not_found", "Assembly not found",
			"the project declares no assembly")
	case errors.Is(err, library.ErrNotFile):
		writeProblem(w, http.StatusNotFound, "asset_not_found", "Asset not found",
			"no such file in the project")
	case errors.Is(err, convert.ErrUnavailable):
		writeProblem(w, http.StatusNotImplemented, "converter_unavailable", "Converter unavailable",
			"this server has no usable Blender converter; .blend previews need MESHSTUDIO_BLENDER_BIN or MESHSTUDIO_BLENDER_IMAGE")
	case errors.Is(err, convert.ErrFailed):
		writeProblem(w, http.StatusUnprocessableEntity, "conversion_failed", "Conversion failed",
			fmt.Sprintf("the Blender converter could not process this file: %v", err))
	case errors.Is(err, fs.ErrNotExist):
		writeProblem(w, http.StatusNotFound, notFoundCode, notFoundTitle,
			"nothing found at the requested path")
	default:
		s.log.Error("unhandled error", "error", err)
		writeProblem(w, http.StatusInternalServerError, "internal", "Internal error",
			"the request could not be completed")
	}
}

// checkParams enforces the contract's 400 invalid_query for unknown
// parameters, keeping the surface additive-only in behaviour too.
func checkParams(r *http.Request, allowed ...string) error {
	for key := range r.URL.Query() {
		if !slices.Contains(allowed, key) {
			return invalidQueryf("unknown query parameter %q", key)
		}
	}
	return nil
}

func requirePath(r *http.Request) (string, error) {
	p := r.URL.Query().Get("path")
	if strings.TrimSpace(p) == "" {
		return "", invalidQueryf(`query parameter "path" is required`)
	}
	return p, nil
}

func writeJSON(w http.ResponseWriter, status int, v any) error {
	buf, err := json.Marshal(v)
	if err != nil {
		return fmt.Errorf("encoding response: %w", err)
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_, err = w.Write(buf)
	return err
}

// writeJSONCached buffers the (small, one-level) payload to derive a weak
// ETag from its content hash and answers If-None-Match with 304.
func writeJSONCached(w http.ResponseWriter, r *http.Request, v any) error {
	buf, err := json.Marshal(v)
	if err != nil {
		return fmt.Errorf("encoding response: %w", err)
	}
	sum := sha256.Sum256(buf)
	etag := `W/"` + hex.EncodeToString(sum[:8]) + `"`
	w.Header().Set("ETag", etag)
	if etagMatches(r.Header.Get("If-None-Match"), etag) {
		w.WriteHeader(http.StatusNotModified)
		return nil
	}
	w.Header().Set("Cache-Control", "private, max-age=30, must-revalidate")
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	_, err = w.Write(buf)
	return err
}

func etagMatches(header, etag string) bool {
	if header == "" {
		return false
	}
	if strings.TrimSpace(header) == "*" {
		return true
	}
	strip := func(v string) string {
		return strings.TrimPrefix(strings.TrimSpace(v), "W/")
	}
	for _, candidate := range strings.Split(header, ",") {
		if strip(candidate) == strip(etag) {
			return true
		}
	}
	return false
}

// statusWriter captures the response status for the request log.
type statusWriter struct {
	http.ResponseWriter
	status int
	bytes  int
}

func (sw *statusWriter) WriteHeader(code int) {
	sw.status = code
	sw.ResponseWriter.WriteHeader(code)
}

func (sw *statusWriter) Write(b []byte) (int, error) {
	if sw.status == 0 {
		sw.status = http.StatusOK
	}
	n, err := sw.ResponseWriter.Write(b)
	sw.bytes += n
	return n, err
}

// requestLog logs one line per request. Paths and query strings are logged
// (attempted traversals included — that is their diagnostic value); file
// contents and filesystem absolutes never are.
func requestLog(next http.Handler, log *slog.Logger) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		sw := &statusWriter{ResponseWriter: w}
		next.ServeHTTP(sw, r)
		status := sw.status
		if status == 0 {
			status = http.StatusOK
		}
		log.Info("request",
			"method", r.Method,
			"path", r.URL.Path,
			"query", r.URL.RawQuery,
			"status", status,
			"bytes", sw.bytes,
			"dur", time.Since(start).Round(time.Microsecond),
		)
	})
}

// cors adds single-origin CORS for GET plus the Range header, which is not a
// CORS-safelisted header and therefore triggers preflights. Disabled unless
// MESHSTUDIO_CORS_ORIGIN is set; the README recommends the Vite proxy instead.
func cors(next http.Handler, origin string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Add("Vary", "Origin")
		if reqOrigin := r.Header.Get("Origin"); reqOrigin == "" || reqOrigin == origin {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Range, Content-Type")
			w.Header().Set("Access-Control-Expose-Headers", "Accept-Ranges, Content-Length, Content-Range, ETag, Last-Modified")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}
