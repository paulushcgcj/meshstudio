package library

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	_ "image/gif"  // header-only decode for gif dimensions
	_ "image/jpeg" // header-only decode for jpg dimensions
	_ "image/png"  // header-only decode for png dimensions
	"io"
	"io/fs"
	"math"
	"os"
	"path"
	"strconv"
	"strings"
)

// ProjectFile is one file inside a project folder. ID is the project-relative
// slash path (nested files exist in hand-organised projects), which is what
// the asset endpoint's file parameter takes back.
type ProjectFile struct {
	ID            string  `json:"id"`
	Name          string  `json:"name"`
	Kind          string  `json:"kind"`
	Format        string  `json:"format"`
	SizeBytes     int64   `json:"sizeBytes"`
	SizeMB        float64 `json:"sizeMB"`
	Renderable    bool    `json:"renderable"`
	TriangleCount *int64  `json:"triangleCount,omitempty"`
	BoundingBoxMm *Vec3   `json:"boundingBoxMm,omitempty"`
	WidthPx       *int    `json:"widthPx,omitempty"`
	HeightPx      *int    `json:"heightPx,omitempty"`
}

// FileListing is a paginated file listing envelope.
type FileListing struct {
	Items      []ProjectFile `json:"items"`
	NextCursor *string       `json:"nextCursor"`
	Total      *int          `json:"total"`
	Truncated  bool          `json:"truncated"`
}

// FileEntry is the collected on-disk fact for one project file.
type FileEntry struct {
	ID     string
	Name   string
	Abs    string
	Size   int64
	Format string
	Kind   string
}

// Walk budgets: a project listing is bounded so one pathological folder
// (deep nesting or thousands of files) cannot turn a request into a crawl.
const (
	walkFileBudget = 2000
	walkDirBudget  = 200
)

// FilesPage lists a project's files with pagination. It walks in deterministic
// order (name-sorted per directory, depth-first as encountered), skips offset
// matching files, collects up to limit, and probes one extra matching file to
// set NextCursor. Geometry/dimensions are derived only for the returned page.
func (r *Repo) FilesPage(ctx context.Context, rel, kind string, offset, limit int) (*FileListing, error) {
	want, err := kindFilter(kind)
	if err != nil {
		return nil, err
	}
	if offset < 0 {
		return nil, fmt.Errorf("offset must not be negative: %w", ErrInvalidQuery)
	}
	if limit < 1 {
		return nil, fmt.Errorf("limit must be at least 1: %w", ErrInvalidQuery)
	}
	k, err := r.projectDir(ctx, rel)
	if err != nil {
		return nil, err
	}
	entries, hasMore, truncated, err := r.collectFilesWindow(ctx, k.abs, "", k.entries, want, offset, limit)
	if err != nil {
		return nil, err
	}
	items := make([]ProjectFile, 0, len(entries))
	for _, e := range entries {
		pf := ProjectFile{
			ID:         e.ID,
			Name:       e.Name,
			Kind:       e.Kind,
			Format:     e.Format,
			SizeBytes:  e.Size,
			SizeMB:     round1MB(e.Size),
			Renderable: isRenderableModelFormat(e.Format),
		}
		if e.Format == "stl" {
			geo, err := InspectSTL(ctx, e.Abs, e.Size)
			if err != nil {
				if ctxErr := ctx.Err(); ctxErr != nil {
					return nil, ctxErr
				}
			} else {
				pf.TriangleCount = geo.TriangleCount
				pf.BoundingBoxMm = geo.BoundingBoxMm
			}
		}
		if e.Format == "png" || e.Format == "jpg" || e.Format == "gif" || e.Format == "webp" {
			if w, h, ok := imageDimensions(e.Format, e.Abs); ok {
				pf.WidthPx = &w
				pf.HeightPx = &h
			}
		}
		items = append(items, pf)
	}
	var next *string
	if hasMore {
		n := strconv.Itoa(offset + len(items))
		next = &n
	}
	return &FileListing{Items: items, NextCursor: next, Total: nil, Truncated: truncated}, nil
}

// collectFilesWindow walks a project directory in the same deterministic order
// as collectFiles, but only materializes matching entries in the
// [offset, offset+limit) window. It probes one extra matching entry to report
// hasMore. truncated is true only when a hard safety cap stopped the walk
// before exhaustion.
func (r *Repo) collectFilesWindow(ctx context.Context, abs, relForID string, preloaded []os.DirEntry, wantKind string, offset, limit int) ([]FileEntry, bool, bool, error) {
	page := make([]FileEntry, 0, limit)
	seen := 0  // matching files seen (including skipped)
	files := 0 // total regular files encountered (budget)
	dirs := 0
	hasMore := false
	truncated := false

	var walk func(dirAbs, dirRel string, entries []os.DirEntry) (bool, error)
	walk = func(dirAbs, dirRel string, entries []os.DirEntry) (bool, error) {
		for _, e := range entries {
			if err := ctx.Err(); err != nil {
				return false, err
			}
			if files >= walkFileBudget || dirs >= walkDirBudget {
				truncated = true
				return false, nil
			}
			if isHidden(e.Name()) {
				continue
			}
			childAbs := dirAbs + string(os.PathSeparator) + e.Name()
			childRel := path.Join(dirRel, e.Name())
			if e.IsDir() {
				dirs++
				sub, err := visibleEntries(childAbs)
				if err != nil {
					continue
				}
				cont, err := walk(childAbs, childRel, sub)
				if err != nil {
					return false, err
				}
				if !cont {
					return false, nil
				}
				continue
			}
			info, err := e.Info()
			if err != nil || !info.Mode().IsRegular() {
				continue
			}
			files++
			format := Format(e.Name())
			kind := Kind(format)
			if wantKind != "" && kind != wantKind {
				continue
			}
			if seen < offset {
				seen++
				continue
			}
			if len(page) < limit {
				page = append(page, FileEntry{
					ID:     childRel,
					Name:   e.Name(),
					Abs:    childAbs,
					Size:   info.Size(),
					Format: format,
					Kind:   kind,
				})
				seen++
				continue
			}
			hasMore = true
			return false, nil
		}
		return true, nil
	}

	entries := preloaded
	if entries == nil {
		var err error
		entries, err = visibleEntries(abs)
		if err != nil {
			return nil, false, false, err
		}
	}
	if _, err := walk(abs, relForID, entries); err != nil {
		return nil, false, false, err
	}
	return page, hasMore, truncated, nil
}

// collectFiles walks a project directory recursively within budget. Both
// project layouts land here: downloaded projects keep payloads in files/ and
// images/, hand-organised ones scatter models at top level or in variant
// subdirectories. Hidden entries never surface; symlinks are skipped in
// listings (their target's size is not the link's, and the asset endpoint
// resolves them explicitly anyway).
func (r *Repo) collectFiles(ctx context.Context, abs, relForID string, preloaded []os.DirEntry) ([]FileEntry, error) {
	out := []FileEntry{}
	dirs := 0
	var walk func(dirAbs, dirRel string, entries []os.DirEntry) error
	walk = func(dirAbs, dirRel string, entries []os.DirEntry) error {
		for _, e := range entries {
			if len(out) >= walkFileBudget || dirs >= walkDirBudget {
				return nil
			}
			if err := ctx.Err(); err != nil {
				return err
			}
			if isHidden(e.Name()) {
				continue
			}
			childAbs := dirAbs + string(os.PathSeparator) + e.Name()
			childRel := path.Join(dirRel, e.Name())
			if e.IsDir() {
				dirs++
				sub, err := visibleEntries(childAbs)
				if err != nil {
					continue // unreadable subdirectory must not fail the listing
				}
				if err := walk(childAbs, childRel, sub); err != nil {
					return err
				}
				continue
			}
			info, err := e.Info()
			if err != nil || !info.Mode().IsRegular() {
				continue
			}
			format := Format(e.Name())
			out = append(out, FileEntry{
				ID:     childRel,
				Name:   e.Name(),
				Abs:    childAbs,
				Size:   info.Size(),
				Format: format,
				Kind:   Kind(format),
			})
		}
		return nil
	}
	entries := preloaded
	if entries == nil {
		var err error
		entries, err = visibleEntries(abs)
		if err != nil {
			return nil, err
		}
	}
	if err := walk(abs, relForID, entries); err != nil {
		return nil, err
	}
	return out, nil
}

// kindFilter maps the contract's kind query parameter to the payload kinds.
func kindFilter(query string) (string, error) {
	switch query {
	case "", "all":
		return "", nil
	case "3d":
		return KindModel, nil
	case "image":
		return KindImage, nil
	default:
		return "", fmt.Errorf("kind must be one of 3d, image, all: %w", ErrInvalidQuery)
	}
}

// Files lists a project's files with geometry facts for STLs and dimensions
// for png/jpg images. Geometry is derived lazily per request, never cached
// and never computed during a tree walk.
func (r *Repo) Files(ctx context.Context, rel, kind string) ([]ProjectFile, error) {
	want, err := kindFilter(kind)
	if err != nil {
		return nil, err
	}
	k, err := r.projectDir(ctx, rel)
	if err != nil {
		return nil, err
	}
	entries, err := r.collectFiles(ctx, k.abs, "", k.entries)
	if err != nil {
		return nil, err
	}
	out := make([]ProjectFile, 0, len(entries))
	for _, e := range entries {
		if want != "" && e.Kind != want {
			continue
		}
		pf := ProjectFile{
			ID:         e.ID,
			Name:       e.Name,
			Kind:       e.Kind,
			Format:     e.Format,
			SizeBytes:  e.Size,
			SizeMB:     round1MB(e.Size),
			Renderable: isRenderableModelFormat(e.Format),
		}
		if e.Format == "stl" {
			geo, err := InspectSTL(ctx, e.Abs, e.Size)
			if err != nil {
				if ctxErr := ctx.Err(); ctxErr != nil {
					return nil, ctxErr
				}
				// A file that became unreadable between listing and parsing
				// loses its geometry, not the whole response.
			} else {
				pf.TriangleCount = geo.TriangleCount
				pf.BoundingBoxMm = geo.BoundingBoxMm
			}
		}
		if e.Format == "png" || e.Format == "jpg" || e.Format == "gif" || e.Format == "webp" {
			if w, h, ok := imageDimensions(e.Format, e.Abs); ok {
				pf.WidthPx = &w
				pf.HeightPx = &h
			}
		}
		out = append(out, pf)
	}
	return out, nil
}

// imageDimensions reads only the image header (image.DecodeConfig), never the
// pixels. gif is registered by the image/gif import below; webp has no
// stdlib decoder at all and gets its own RIFF header probe.
func imageDimensions(format, abs string) (int, int, bool) {
	if format == "webp" {
		return webpDimensions(abs)
	}
	f, err := os.Open(abs)
	if err != nil {
		return 0, 0, false
	}
	defer f.Close()
	cfg, _, err := image.DecodeConfig(f)
	if err != nil {
		return 0, 0, false
	}
	return cfg.Width, cfg.Height, true
}

// webpDimensions parses the WebP RIFF header (lossy VP8, lossless VP8L and
// extended VP8X forms) reading at most 30 bytes. Format references: RFC-free
// but stable since 2010 — "RIFF" size "WEBP" then the first chunk.
func webpDimensions(abs string) (int, int, bool) {
	f, err := os.Open(abs)
	if err != nil {
		return 0, 0, false
	}
	defer f.Close()

	head := make([]byte, 30)
	n, err := io.ReadFull(f, head)
	if err != nil && !(errors.Is(err, io.ErrUnexpectedEOF) && n >= 16) {
		return 0, 0, false
	}
	if string(head[0:4]) != "RIFF" || string(head[8:12]) != "WEBP" {
		return 0, 0, false
	}
	switch string(head[12:16]) {
	case "VP8 ": // lossy: dimensions at frame header bytes 26-29 (u16 LE, 14-bit)
		if n < 30 {
			return 0, 0, false
		}
		w := int(binary.LittleEndian.Uint16(head[26:28])) & 0x3fff
		h := int(binary.LittleEndian.Uint16(head[28:30])) & 0x3fff
		return w, h, true
	case "VP8L": // lossless: 14-bit w-1/h-1 packed after the signature byte
		if n < 25 {
			return 0, 0, false
		}
		bits := binary.LittleEndian.Uint32(head[21:25])
		w := int(bits&0x3FFF) + 1
		h := int((bits>>14)&0x3FFF) + 1
		return w, h, true
	case "VP8X": // extended: 24-bit LE sizes at 24/27
		if n < 30 {
			return 0, 0, false
		}
		w := (int(head[24]) | int(head[25])<<8 | int(head[26])<<16) + 1
		h := (int(head[27]) | int(head[28])<<8 | int(head[29])<<16) + 1
		return w, h, true
	default:
		return 0, 0, false
	}
}

// Asset opens one regular file inside a project for streaming; the caller
// closes it. The file path goes through the same containment resolution as
// every other entry point, so "files/model.stl" works and "../x" or ".env"
// cannot.
func (r *Repo) Asset(ctx context.Context, rel, file string) (*os.File, fs.FileInfo, error) {
	// Reject traversal components before path.Join can clean them away, so a
	// traversal attempt is always ErrInvalidPath regardless of its target.
	for _, p := range strings.Split(file, "/") {
		if p == "." || p == ".." {
			return nil, nil, fmt.Errorf("%w (%q)", ErrInvalidPath, file)
		}
	}
	projAbs, err := r.resolve(ctx, rel)
	if err != nil {
		return nil, nil, err
	}
	fileAbs, err := r.resolve(ctx, path.Join(cleanRel(rel), file))
	if err != nil {
		return nil, nil, err
	}
	if !within(projAbs, fileAbs) {
		return nil, nil, fmt.Errorf("%w: asset escapes its project", ErrInvalidPath)
	}
	st, err := os.Stat(fileAbs)
	if err != nil {
		return nil, nil, translateMissing(err, file)
	}
	if !st.Mode().IsRegular() {
		return nil, nil, fmt.Errorf("%s: %w", file, ErrNotFile)
	}
	f, err := os.Open(fileAbs)
	if err != nil {
		return nil, nil, err
	}
	return f, st, nil
}

// maxDocBytes caps raw document reads; info.md/page.md are kilobytes in
// practice and anything larger is not a document we should buffer.
const maxDocBytes = 1 << 20

// InfoDoc returns the raw bytes of a project's info.md or page.md (doc is
// "info" or "page"). The two documents are kept strictly separate — page.md
// is exposed only under its own name and never conflated with info.md.
func (r *Repo) InfoDoc(ctx context.Context, rel, doc string) ([]byte, error) {
	if doc != "info" && doc != "page" {
		return nil, fmt.Errorf("doc must be info or page: %w", ErrInvalidQuery)
	}
	abs, err := r.resolve(ctx, rel)
	if err != nil {
		return nil, err
	}
	st, err := os.Stat(abs)
	if err != nil {
		return nil, translateMissing(err, rel)
	}
	if !st.IsDir() {
		return nil, fmt.Errorf("%s: %w", rel, fs.ErrNotExist)
	}
	entries, err := visibleEntries(abs)
	if err != nil {
		return nil, err
	}
	name, ok := findEntry(entries, doc+".md")
	if !ok {
		return nil, fmt.Errorf("%s/%s.md: %w", rel, doc, ErrNoInfo)
	}
	f, err := os.Open(abs + string(os.PathSeparator) + name)
	if err != nil {
		return nil, translateMissing(err, name)
	}
	defer f.Close()
	data := make([]byte, 0, 4096)
	buf := make([]byte, 32<<10)
	for int64(len(data)) < maxDocBytes {
		n, readErr := f.Read(buf)
		data = append(data, buf[:n]...)
		if readErr != nil {
			break
		}
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	return data, nil
}

// Assembly returns the project's assembly.json declaration verbatim (after a
// JSON validity check). No project in the surveyed library declares one, so
// the common answer is ErrNoAssembly → 404 assembly_not_found, and the client
// falls back to deriving parts from Files.
func (r *Repo) Assembly(ctx context.Context, rel string) ([]byte, error) {
	abs, err := r.resolve(ctx, rel)
	if err != nil {
		return nil, err
	}
	data, err := os.ReadFile(abs + string(os.PathSeparator) + "assembly.json")
	if err != nil {
		if errors.Is(err, fs.ErrNotExist) {
			return nil, fmt.Errorf("%s: %w", rel, ErrNoAssembly)
		}
		return nil, err
	}
	if !json.Valid(data) {
		return nil, fmt.Errorf("%s: assembly.json is not valid JSON", rel)
	}
	return data, nil
}

func round1MB(sizeBytes int64) float64 {
	return math.Round(float64(sizeBytes)/1e6*10) / 10
}
