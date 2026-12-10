package httpapi

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/paulushcgcj/meshstudio/backend/internal/convert"
	"github.com/paulushcgcj/meshstudio/backend/internal/library"
	"github.com/paulushcgcj/meshstudio/backend/internal/testtree"
)

func newTestRouter(t *testing.T, corsOrigin string) (http.Handler, *testtree.Tree) {
	t.Helper()
	return newTestRouterBlend(t, corsOrigin, nil)
}

func newTestRouterBlend(t *testing.T, corsOrigin string, blend *convert.Converter) (http.Handler, *testtree.Tree) {
	return newTestRouterConv(t, corsOrigin, blend, nil)
}

func newTestRouterConv(t *testing.T, corsOrigin string, blend, scad *convert.Converter) (http.Handler, *testtree.Tree) {
	t.Helper()
	tr := testtree.Standard(t)
	repo, err := library.New(tr.Root(), []string{"mnemon"})
	if err != nil {
		t.Fatalf("library.New: %v", err)
	}
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	return NewRouter(repo, blend, scad, corsOrigin, log), tr
}

func do(t *testing.T, h http.Handler, method, target string, headers map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, target, nil)
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func get(t *testing.T, h http.Handler, target string) *httptest.ResponseRecorder {
	t.Helper()
	return do(t, h, http.MethodGet, target, nil)
}

func q(params map[string]string) string {
	v := url.Values{}
	for key, value := range params {
		v.Set(key, value)
	}
	return v.Encode()
}

type problemBody struct {
	Type   string `json:"type"`
	Title  string `json:"title"`
	Status int    `json:"status"`
	Detail string `json:"detail"`
	Code   string `json:"code"`
}

func decodeProblem(t *testing.T, rec *httptest.ResponseRecorder) problemBody {
	t.Helper()
	if ct := rec.Header().Get("Content-Type"); ct != "application/problem+json" {
		t.Fatalf("Content-Type = %q, want application/problem+json", ct)
	}
	var p problemBody
	if err := json.Unmarshal(rec.Body.Bytes(), &p); err != nil {
		t.Fatalf("problem body %q: %v", rec.Body.String(), err)
	}
	return p
}

func TestHealthEndpoint(t *testing.T) {
	h, _ := newTestRouter(t, "")
	rec := get(t, h, "/api/v1/health")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rec.Code, rec.Body.String())
	}
	var body map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if body["status"] != "ok" || body["version"] != Version {
		t.Errorf("body = %v", body)
	}
	// 4 categories + Plain Project; mnemon excluded from the count.
	if body["folders"] != float64(5) {
		t.Errorf("folders = %v, want 5", body["folders"])
	}
	if got, _ := body["modelRoot"].(string); got == "" {
		t.Error("modelRoot missing")
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("Cache-Control = %q", cc)
	}
}

func TestFoldersEndpoint(t *testing.T) {
	h, tr := newTestRouter(t, "")
	rec := get(t, h, "/api/v1/folders")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rec.Code, rec.Body.String())
	}
	var node library.FolderNode
	if err := json.Unmarshal(rec.Body.Bytes(), &node); err != nil {
		t.Fatal(err)
	}
	names := map[string]bool{}
	for _, c := range node.Categories {
		names[c.Name] = true
	}
	for _, want := range []string{"Household", "Animes", "Cricut", "Warhammer 40.000"} {
		if !names[want] {
			t.Errorf("category %q missing from %v", want, names)
		}
	}
	if len(node.Projects) != 1 || node.Projects[0].DesignID != "Plain Project" {
		t.Errorf("root projects = %+v", node.Projects)
	}
	body := rec.Body.String()
	for _, forbidden := range []string{"mnemon", ".env", ".DS_Store", "escapelink", "download-tracker", "__pycache__", "should-not-surface"} {
		if strings.Contains(body, forbidden) {
			t.Errorf("root listing leaks %q", forbidden)
		}
	}
	if strings.Contains(body, tr.Root()) {
		t.Error("listing leaks the absolute root path")
	}
	etag := rec.Header().Get("ETag")
	if !strings.HasPrefix(etag, `W/"`) {
		t.Fatalf("ETag = %q, want weak validator", etag)
	}
	if cc := rec.Header().Get("Cache-Control"); !strings.Contains(cc, "max-age=30") {
		t.Errorf("Cache-Control = %q", cc)
	}

	// Conditional refetch.
	rec2 := get(t, h, "/api/v1/folders")
	_ = rec2
	rec3 := do(t, h, http.MethodGet, "/api/v1/folders", map[string]string{"If-None-Match": etag})
	if rec3.Code != http.StatusNotModified {
		t.Errorf("If-None-Match status = %d, want 304", rec3.Code)
	}
	if rec3.Body.Len() != 0 {
		t.Errorf("304 body = %q, want empty", rec3.Body.String())
	}
}

func TestFoldersPathAndDepth(t *testing.T) {
	h, _ := newTestRouter(t, "")

	rec := get(t, h, "/api/v1/folders?"+q(map[string]string{"path": "Household"}))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rec.Code, rec.Body.String())
	}
	var household library.FolderNode
	if err := json.Unmarshal(rec.Body.Bytes(), &household); err != nil {
		t.Fatal(err)
	}
	if len(household.Projects) != 1 || household.Projects[0].DesignID != "2440822" {
		t.Errorf("household projects = %+v", household.Projects)
	}
	if got := household.Path; len(got) != 1 || got[0] != "Household" {
		t.Errorf("trail = %v, want [Household]", got)
	}

	recAll := get(t, h, "/api/v1/folders?"+q(map[string]string{"depth": "all"}))
	if recAll.Code != http.StatusOK {
		t.Fatalf("depth=all status = %d", recAll.Code)
	}
	var full library.FolderNode
	if err := json.Unmarshal(recAll.Body.Bytes(), &full); err != nil {
		t.Fatal(err)
	}
	var immolatorFound bool
	for _, c := range full.Categories {
		if c.Name != "Warhammer 40.000" {
			continue
		}
		for _, sub := range c.Children.Categories {
			for _, p := range sub.Children.Projects {
				if p.DesignID == "Immolator" {
					immolatorFound = true
				}
			}
		}
	}
	if !immolatorFound {
		t.Error("depth=all did not nest Warhammer → Adeptus Sororitas → Immolator")
	}

	recBad := get(t, h, "/api/v1/folders?depth=2")
	if recBad.Code != http.StatusBadRequest {
		t.Fatalf("depth=2 status = %d, want 400", recBad.Code)
	}
	if p := decodeProblem(t, recBad); p.Code != "invalid_query" {
		t.Errorf("code = %q", p.Code)
	}
	recUnknown := get(t, h, "/api/v1/folders?bogus=1")
	if recUnknown.Code != http.StatusBadRequest {
		t.Fatalf("unknown param status = %d", recUnknown.Code)
	}
	if p := decodeProblem(t, recUnknown); p.Code != "invalid_query" {
		t.Errorf("code = %q", p.Code)
	}
}

func TestProjectEndpoints(t *testing.T) {
	h, _ := newTestRouter(t, "")

	rec := get(t, h, "/api/v1/project?"+q(map[string]string{"path": testtree.NotepadRel}))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rec.Code, rec.Body.String())
	}
	var s library.ProjectSummary
	if err := json.Unmarshal(rec.Body.Bytes(), &s); err != nil {
		t.Fatal(err)
	}
	if s.DesignID != "2440822" || s.Platform != "makerworld" || s.FileCount != 7 {
		t.Errorf("summary = %+v", s)
	}

	recMeta := get(t, h, "/api/v1/project/meta?"+q(map[string]string{"path": testtree.NotepadRel}))
	if recMeta.Code != http.StatusOK {
		t.Fatalf("meta status = %d", recMeta.Code)
	}
	var m library.ProjectMeta
	if err := json.Unmarshal(recMeta.Body.Bytes(), &m); err != nil {
		t.Fatal(err)
	}
	if m.Domain != "3d-printing" || m.InstanceID != "inst-1" {
		t.Errorf("meta = %+v", m)
	}

	recMissing := get(t, h, "/api/v1/project")
	if p := decodeProblem(t, recMissing); recMissing.Code != http.StatusBadRequest || p.Code != "invalid_query" {
		t.Errorf("missing path = %d %q", recMissing.Code, p.Code)
	}
	recCat := get(t, h, "/api/v1/project?"+q(map[string]string{"path": "Household"}))
	if p := decodeProblem(t, recCat); recCat.Code != http.StatusNotFound || p.Code != "project_not_found" {
		t.Errorf("category-as-project = %d %q", recCat.Code, p.Code)
	}
	recGone := get(t, h, "/api/v1/project?"+q(map[string]string{"path": "nope/nope"}))
	if p := decodeProblem(t, recGone); recGone.Code != http.StatusNotFound || p.Code != "project_not_found" {
		t.Errorf("unknown project = %d %q", recGone.Code, p.Code)
	}
	if !strings.HasPrefix(decodeProblem(t, recGone).Type, "https://meshstudio.local/errors/") {
		t.Error("problem type must be a stable URI")
	}
}

func TestFilesEndpoint(t *testing.T) {
	h, _ := newTestRouter(t, "")
	target := "/api/v1/project/files?" + q(map[string]string{"path": testtree.NotepadRel})
	rec := get(t, h, target)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rec.Code, rec.Body.String())
	}
	var page library.FileListing
	if err := json.Unmarshal(rec.Body.Bytes(), &page); err != nil {
		t.Fatal(err)
	}
	if page.Total != nil {
		t.Fatalf("total = %v, want nil", *page.Total)
	}
	if page.Truncated {
		t.Fatal("truncated = true")
	}
	if page.NextCursor != nil {
		t.Fatalf("nextCursor = %v, want nil for small project", *page.NextCursor)
	}
	byID := map[string]library.ProjectFile{}
	for _, f := range page.Items {
		byID[f.ID] = f
	}
	stl := byID["files/model.stl"]
	if !stl.Renderable || stl.TriangleCount == nil || *stl.TriangleCount != 2 {
		t.Errorf("stl = %+v", stl)
	}
	if stl.BoundingBoxMm == nil || stl.BoundingBoxMm.X != 12 || stl.BoundingBoxMm.Y != 5 || stl.BoundingBoxMm.Z != 4 {
		t.Errorf("bbox = %+v, want {12 5 4}", stl.BoundingBoxMm)
	}
	pngFile := byID["images/cover.png"]
	if pngFile.WidthPx == nil || *pngFile.WidthPx != 2 || pngFile.HeightPx == nil || *pngFile.HeightPx != 3 {
		t.Errorf("png = %+v", pngFile)
	}
	if !byID["files/Notebook v1.3mf"].Renderable {
		t.Error("3mf must be renderable")
	}

	recKind := get(t, h, target+"&kind=3d")
	var modelsPage library.FileListing
	if err := json.Unmarshal(recKind.Body.Bytes(), &modelsPage); err != nil {
		t.Fatal(err)
	}
	if len(modelsPage.Items) != 3 {
		t.Errorf("kind=3d = %d files, want 3", len(modelsPage.Items))
	}
	recBad := get(t, h, target+"&kind=video")
	if p := decodeProblem(t, recBad); recBad.Code != http.StatusBadRequest || p.Code != "invalid_query" {
		t.Errorf("kind=video = %d %q", recBad.Code, p.Code)
	}
	recNotProj := get(t, h, "/api/v1/project/files?"+q(map[string]string{"path": "Household"}))
	if p := decodeProblem(t, recNotProj); recNotProj.Code != http.StatusNotFound || p.Code != "project_not_found" {
		t.Errorf("files on category = %d %q", recNotProj.Code, p.Code)
	}
}

func TestFilesEndpointPagination(t *testing.T) {
	h, _ := newTestRouter(t, "")
	base := "/api/v1/project/files?" + q(map[string]string{"path": testtree.NotepadRel})

	rec1 := get(t, h, base+"&limit=3")
	if rec1.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rec1.Code, rec1.Body.String())
	}
	var page1 library.FileListing
	if err := json.Unmarshal(rec1.Body.Bytes(), &page1); err != nil {
		t.Fatal(err)
	}
	if len(page1.Items) != 3 {
		t.Fatalf("page1 items = %d, want 3", len(page1.Items))
	}
	if page1.NextCursor == nil || *page1.NextCursor != "3" {
		t.Fatalf("page1 nextCursor = %v, want 3", page1.NextCursor)
	}
	if page1.Total != nil || page1.Truncated {
		t.Fatalf("page1 total/truncated = %v/%v", page1.Total, page1.Truncated)
	}

	rec2 := get(t, h, base+"&limit=3&cursor="+url.QueryEscape(*page1.NextCursor))
	if rec2.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rec2.Code, rec2.Body.String())
	}
	var page2 library.FileListing
	if err := json.Unmarshal(rec2.Body.Bytes(), &page2); err != nil {
		t.Fatal(err)
	}
	if len(page2.Items) != 3 {
		t.Fatalf("page2 items = %d, want 3", len(page2.Items))
	}
	if page2.NextCursor == nil || *page2.NextCursor != "6" {
		t.Fatalf("page2 nextCursor = %v, want 6", page2.NextCursor)
	}

	rec3 := get(t, h, base+"&limit=3&cursor=6")
	if rec3.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rec3.Code, rec3.Body.String())
	}
	var page3 library.FileListing
	if err := json.Unmarshal(rec3.Body.Bytes(), &page3); err != nil {
		t.Fatal(err)
	}
	if len(page3.Items) != 1 {
		t.Fatalf("page3 items = %d, want 1", len(page3.Items))
	}
	if page3.NextCursor != nil {
		t.Fatalf("page3 nextCursor = %v, want nil", *page3.NextCursor)
	}

	// Invalid cursor / limit.
	for _, target := range []string{
		base + "&cursor=not-a-number",
		base + "&cursor=-1",
		base + "&limit=0",
		base + "&limit=501",
		base + "&limit=abc",
	} {
		rec := get(t, h, target)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("%s status = %d, want 400", target, rec.Code)
		}
		p := decodeProblem(t, rec)
		if p.Code != "invalid_query" {
			t.Fatalf("%s code = %q, want invalid_query", target, p.Code)
		}
	}
}

func TestInfoEndpoint(t *testing.T) {
	h, _ := newTestRouter(t, "")
	base := "/api/v1/project/info?" + q(map[string]string{"path": testtree.NotepadRel})

	rec := get(t, h, base)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "text/markdown; charset=utf-8" {
		t.Errorf("Content-Type = %q", ct)
	}
	if !strings.HasPrefix(rec.Body.String(), "---") {
		t.Errorf("info body = %q", rec.Body.String())
	}

	recPage := get(t, h, base+"&doc=page")
	if recPage.Code != http.StatusOK || recPage.Body.String() != "# Page two\n" {
		t.Errorf("page = %d %q", recPage.Code, recPage.Body.String())
	}
	if recPage.Body.String() == rec.Body.String() {
		t.Error("page.md must not be conflated with info.md")
	}

	recNo := get(t, h, "/api/v1/project/info?"+q(map[string]string{"path": testtree.PlainRel}))
	if p := decodeProblem(t, recNo); recNo.Code != http.StatusNotFound || p.Code != "info_not_found" {
		t.Errorf("missing info = %d %q", recNo.Code, p.Code)
	}
	recBad := get(t, h, base+"&doc=readme")
	if p := decodeProblem(t, recBad); recBad.Code != http.StatusBadRequest || p.Code != "invalid_query" {
		t.Errorf("doc=readme = %d %q", recBad.Code, p.Code)
	}
}

func TestAssemblyEndpoint(t *testing.T) {
	h, _ := newTestRouter(t, "")
	rec := get(t, h, "/api/v1/project/assembly?"+q(map[string]string{"path": testtree.PlainRel}))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rec.Code, rec.Body.String())
	}
	if !strings.Contains(rec.Body.String(), "buildPlateMm") {
		t.Errorf("assembly = %q", rec.Body.String())
	}
	recNo := get(t, h, "/api/v1/project/assembly?"+q(map[string]string{"path": testtree.NotepadRel}))
	if p := decodeProblem(t, recNo); recNo.Code != http.StatusNotFound || p.Code != "assembly_not_found" {
		t.Errorf("no assembly = %d %q", recNo.Code, p.Code)
	}
}

func assetTarget(file string) string {
	return "/api/v1/project/asset?" + q(map[string]string{"path": testtree.NotepadRel, "file": file})
}

func TestAssetEndpoint(t *testing.T) {
	h, _ := newTestRouter(t, "")
	rec := get(t, h, assetTarget("files/model.stl"))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rec.Code, rec.Body.String())
	}
	want := testtree.ModelSTL
	if rec.Body.Len() != len(want) {
		t.Fatalf("body = %d bytes, want %d", rec.Body.Len(), len(want))
	}
	if ct := rec.Header().Get("Content-Type"); ct != "model/stl" {
		t.Errorf("Content-Type = %q", ct)
	}
	if ar := rec.Header().Get("Accept-Ranges"); ar != "bytes" {
		t.Errorf("Accept-Ranges = %q", ar)
	}
	etag := rec.Header().Get("ETag")
	if etag == "" || strings.HasPrefix(etag, "W/") {
		t.Errorf("ETag = %q, want a strong validator", etag)
	}
	if cc := rec.Header().Get("Cache-Control"); !strings.Contains(cc, "max-age=300") {
		t.Errorf("Cache-Control = %q", cc)
	}

	// Conditional GET.
	rec304 := do(t, h, http.MethodGet, assetTarget("files/model.stl"), map[string]string{"If-None-Match": etag})
	if rec304.Code != http.StatusNotModified {
		t.Errorf("If-None-Match = %d, want 304", rec304.Code)
	}

	// HEAD works through the GET pattern.
	recHead := do(t, h, http.MethodHead, assetTarget("files/model.stl"), nil)
	if recHead.Code != http.StatusOK || recHead.Body.Len() != 0 {
		t.Errorf("HEAD = %d with %d body bytes", recHead.Code, recHead.Body.Len())
	}
}

func TestAssetRange(t *testing.T) {
	h, _ := newTestRouter(t, "")
	full := testtree.ModelSTL
	total := len(full)

	tests := []struct {
		name      string
		rng       string
		wantCode  int
		wantRange string
		wantBody  []byte
	}{
		{"first ten bytes", "bytes=0-9", http.StatusPartialContent, "bytes 0-9/184", full[:10]},
		{"open-ended", "bytes=84-", http.StatusPartialContent, "bytes 84-183/184", full[84:]},
		{"suffix", "bytes=-50", http.StatusPartialContent, "bytes 134-183/184", full[total-50:]},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			rec := do(t, h, http.MethodGet, assetTarget("files/model.stl"), map[string]string{"Range": tc.rng})
			if rec.Code != tc.wantCode {
				t.Fatalf("status = %d, want %d (body %q)", rec.Code, tc.wantCode, rec.Body.String())
			}
			if cr := rec.Header().Get("Content-Range"); cr != tc.wantRange {
				t.Errorf("Content-Range = %q, want %q", cr, tc.wantRange)
			}
			if rec.Body.Len() != len(tc.wantBody) {
				t.Errorf("body = %d bytes, want %d", rec.Body.Len(), len(tc.wantBody))
			}
		})
	}

	// Unsatisfiable range must answer problem+json, not ServeContent's text.
	rec := do(t, h, http.MethodGet, assetTarget("files/model.stl"), map[string]string{"Range": "bytes=100000-100010"})
	if rec.Code != http.StatusRequestedRangeNotSatisfiable {
		t.Fatalf("status = %d, want 416", rec.Code)
	}
	p := decodeProblem(t, rec)
	if p.Code != "range_not_satisfiable" || p.Status != 416 {
		t.Errorf("problem = %+v", p)
	}
}

// TestPathSecuritySweep is the non-negotiable battery: dotfiles, traversal,
// encoded traversal, absolute injection and symlink escapes must all fail
// closed, and no error may leak the absolute root path.
func TestPathSecuritySweep(t *testing.T) {
	h, tr := newTestRouter(t, "")
	tests := []struct {
		name     string
		target   string
		wantCode int
		wantKind string // problem code, "" = don't check
	}{
		{"asset root env", "/api/v1/project/asset?" + q(map[string]string{"path": testtree.PlainRel, "file": ".env"}), http.StatusBadRequest, "invalid_path"},
		{"asset project env", assetTarget(".env"), http.StatusBadRequest, "invalid_path"},
		{"asset traversal to env", assetTarget("../../.env"), http.StatusBadRequest, "invalid_path"},
		{"asset encoded traversal", "/api/v1/project/asset?path=%2e%2e%2f%2e%2e&file=passwd", http.StatusBadRequest, "invalid_path"},
		{"asset escaping symlink", "/api/v1/project/asset?" + q(map[string]string{"path": testtree.PlainRel, "file": "../escapelink.txt"}), http.StatusBadRequest, "invalid_path"},
		{"asset hidden inside project", "/api/v1/project/asset?" + q(map[string]string{"path": testtree.PlainRel, "file": ".hidden-inside.stl"}), http.StatusBadRequest, "invalid_path"},
		{"asset missing path dotfile", "/api/v1/project/asset?file=.env", http.StatusBadRequest, "invalid_query"},
		{"folders traversal", "/api/v1/folders?" + q(map[string]string{"path": "../../etc"}), http.StatusBadRequest, "invalid_path"},
		{"folders encoded traversal", "/api/v1/folders?path=%2e%2e%2f%2e%2e%2fetc", http.StatusBadRequest, "invalid_path"},
		{"folders absolute injection", "/api/v1/folders?path=%2Fetc%2Fpasswd", http.StatusNotFound, "folder_not_found"},
		{"folders dotfile", "/api/v1/folders?" + q(map[string]string{"path": ".env"}), http.StatusBadRequest, "invalid_path"},
		{"folders excluded", "/api/v1/folders?" + q(map[string]string{"path": "mnemon"}), http.StatusNotFound, "folder_not_found"},
		{"project excluded file", "/api/v1/project/files?" + q(map[string]string{"path": "mnemon"}), http.StatusNotFound, "project_not_found"},
		{"info dotfile", "/api/v1/project/info?" + q(map[string]string{"path": ".env"}), http.StatusBadRequest, "invalid_path"},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			rec := get(t, h, tc.target)
			if rec.Code == http.StatusOK {
				t.Fatalf("MUST NOT serve: status 200 body=%.120q", rec.Body.String())
			}
			if rec.Code != tc.wantCode {
				t.Errorf("status = %d, want %d (body %q)", rec.Code, tc.wantCode, rec.Body.String())
			}
			p := decodeProblem(t, rec)
			if tc.wantKind != "" && p.Code != tc.wantKind {
				t.Errorf("code = %q, want %q", p.Code, tc.wantKind)
			}
			if strings.Contains(rec.Body.String(), tr.Root()) {
				t.Errorf("body leaks absolute root: %q", rec.Body.String())
			}
		})
	}
}

func TestUnknownRouteAndMethod(t *testing.T) {
	h, _ := newTestRouter(t, "")
	rec := get(t, h, "/api/v1/bogus")
	if p := decodeProblem(t, rec); rec.Code != http.StatusNotFound || p.Code != "not_found" {
		t.Errorf("unknown route = %d %q", rec.Code, p.Code)
	}
	recPost := do(t, h, http.MethodPost, "/api/v1/health", nil)
	if p := decodeProblem(t, recPost); recPost.Code != http.StatusMethodNotAllowed || p.Code != "method_not_allowed" {
		t.Errorf("POST = %d %q", recPost.Code, p.Code)
	}
	if allow := recPost.Header().Get("Allow"); !strings.Contains(allow, "GET") {
		t.Errorf("Allow = %q", allow)
	}
}

func TestCORS(t *testing.T) {
	const origin = "http://localhost:5173"

	t.Run("enabled", func(t *testing.T) {
		h, _ := newTestRouter(t, origin)
		rec := do(t, h, http.MethodGet, "/api/v1/health", map[string]string{"Origin": origin})
		if got := rec.Header().Get("Access-Control-Allow-Origin"); got != origin {
			t.Errorf("Allow-Origin = %q", got)
		}
		if got := rec.Header().Get("Access-Control-Expose-Headers"); !strings.Contains(got, "Content-Range") {
			t.Errorf("Expose-Headers = %q, must expose Content-Range for streaming", got)
		}
		pre := do(t, h, http.MethodOptions, "/api/v1/project/asset", map[string]string{
			"Origin":                         origin,
			"Access-Control-Request-Method":  "GET",
			"Access-Control-Request-Headers": "Range",
		})
		if pre.Code != http.StatusNoContent {
			t.Errorf("preflight = %d, want 204", pre.Code)
		}
		if got := pre.Header().Get("Access-Control-Allow-Headers"); !strings.Contains(got, "Range") {
			t.Errorf("Allow-Headers = %q, must include Range", got)
		}
		foreign := do(t, h, http.MethodGet, "/api/v1/health", map[string]string{"Origin": "http://evil.example"})
		if got := foreign.Header().Get("Access-Control-Allow-Origin"); got != "" {
			t.Errorf("foreign origin got Allow-Origin %q", got)
		}
	})

	t.Run("disabled by default", func(t *testing.T) {
		h, _ := newTestRouter(t, "")
		rec := do(t, h, http.MethodGet, "/api/v1/health", map[string]string{"Origin": origin})
		if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "" {
			t.Errorf("CORS must be off by default, got %q", got)
		}
	})
}

// TestBlendAsset covers the .blend -> GLB asset path end to end: a clear
// 501 without a converter, cached GLB bytes with one, and a typed 422 when
// the conversion itself fails.
func TestBlendAsset(t *testing.T) {
	blendQuery := func(rel, file string) string {
		return "/api/v1/project/asset?path=" + url.QueryEscape(rel) + "&file=" + url.QueryEscape(file)
	}

	t.Run("no converter answers 501 problem+json", func(t *testing.T) {
		h, tr := newTestRouter(t, "")
		tr.Write(testtree.CricutRel+"/sculpt.blend", "BLEND-BINARY-PLACEHOLDER")
		rec := get(t, h, blendQuery(testtree.CricutRel, "sculpt.blend"))
		if rec.Code != http.StatusNotImplemented {
			t.Fatalf("status = %d, want 501", rec.Code)
		}
		if !strings.Contains(rec.Body.String(), "converter_unavailable") {
			t.Errorf("body = %s, want converter_unavailable", rec.Body.String())
		}
	})

	t.Run("stub blender output is served as glb", func(t *testing.T) {
		dir := t.TempDir()
		stub := filepath.Join(dir, "fake-blender")
		// Last argv is the output path (the `--` convention).
		script := "#!/bin/sh\nfor last in \"$@\"; do :; done\nprintf 'GLB!BYTES' > \"$last\"\n"
		if err := os.WriteFile(stub, []byte(script), 0o755); err != nil {
			t.Fatal(err)
		}
		conv := convert.New(convert.Options{Bin: stub, Dir: filepath.Join(dir, "cache")})
		h, tr := newTestRouterBlend(t, "", conv)
		tr.Write(testtree.CricutRel+"/sculpt.blend", "BLEND-BINARY-PLACEHOLDER")

		rec := get(t, h, blendQuery(testtree.CricutRel, "sculpt.blend"))
		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200 (body %s)", rec.Code, rec.Body.String())
		}
		if got := rec.Header().Get("Content-Type"); got != "model/gltf-binary" {
			t.Errorf("content-type = %q, want model/gltf-binary", got)
		}
		if rec.Body.String() != "GLB!BYTES" {
			t.Errorf("body = %q, want the converted bytes", rec.Body.String())
		}

		// Second request is served from the cache (stub would overwrite again;
		// identity is what matters: same bytes, no error).
		rec2 := get(t, h, blendQuery(testtree.CricutRel, "sculpt.blend"))
		if rec2.Code != http.StatusOK || rec2.Body.String() != "GLB!BYTES" {
			t.Errorf("cached serve = %d %q", rec2.Code, rec2.Body.String())
		}
	})

	t.Run("failing blender answers 422", func(t *testing.T) {
		dir := t.TempDir()
		stub := filepath.Join(dir, "fake-blender")
		if err := os.WriteFile(stub, []byte("#!/bin/sh\necho boom >&2\nexit 1\n"), 0o755); err != nil {
			t.Fatal(err)
		}
		conv := convert.New(convert.Options{Bin: stub, Dir: filepath.Join(dir, "cache")})
		h, tr := newTestRouterBlend(t, "", conv)
		tr.Write(testtree.CricutRel+"/broken.blend", "BLEND-BINARY-PLACEHOLDER")

		rec := get(t, h, blendQuery(testtree.CricutRel, "broken.blend"))
		if rec.Code != http.StatusUnprocessableEntity {
			t.Fatalf("status = %d, want 422 (body %s)", rec.Code, rec.Body.String())
		}
		if !strings.Contains(rec.Body.String(), "conversion_failed") {
			t.Errorf("body = %s, want conversion_failed", rec.Body.String())
		}
	})
}

func TestSearchEndpoint(t *testing.T) {
	h, _ := newTestRouter(t, "")

	rec := get(t, h, "/api/v1/search?q=kamehameha")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body %s)", rec.Code, rec.Body.String())
	}
	var body struct {
		Items []struct {
			Kind string `json:"kind"`
			Path string `json:"path"`
		} `json:"items"`
		Truncated bool `json:"truncated"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if len(body.Items) != 1 || body.Items[0].Kind != "project" || body.Items[0].Path != "/"+testtree.GokuRel {
		t.Errorf("items = %+v, want the goku project", body.Items)
	}
	if body.Truncated {
		t.Error("truncated = true, want false for a complete walk")
	}

	rec = get(t, h, "/api/v1/search?q=g")
	if rec.Code != http.StatusBadRequest {
		t.Errorf("short term status = %d, want 400", rec.Code)
	}
	rec = get(t, h, "/api/v1/search")
	if rec.Code != http.StatusBadRequest {
		t.Errorf("missing q status = %d, want 400", rec.Code)
	}
	rec = get(t, h, "/api/v1/search?q=goku&bogus=1")
	if rec.Code != http.StatusBadRequest {
		t.Errorf("unknown param status = %d, want 400", rec.Code)
	}
}

// TestScadAsset mirrors the blend case: 501 without a converter, cached STL
// bytes served for .scad requests.
func TestScadAsset(t *testing.T) {
	h, tr := newTestRouter(t, "")
	tr.Write(testtree.GokuRel+"/bracket.scad", "cube(20);")
	rec := get(t, h, "/api/v1/project/asset?path="+url.QueryEscape(testtree.GokuRel)+"&file=bracket.scad")
	if rec.Code != http.StatusNotImplemented {
		t.Fatalf("no-converter status = %d, want 501 (body %s)", rec.Code, rec.Body.String())
	}
	if !strings.Contains(rec.Body.String(), "converter_unavailable") {
		t.Errorf("body = %s, want converter_unavailable", rec.Body.String())
	}

	dir := t.TempDir()
	stub := filepath.Join(dir, "fake-openscad")
	script := "#!/bin/sh\nprev=\"\"\nfor a in \"$@\"; do if [ \"$prev\" = \"-o\" ]; then printf 'STL!' > \"$a\"; fi; prev=\"$a\"; done\n"
	if err := os.WriteFile(stub, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	scad := convert.NewScad(convert.Options{Bin: stub, Dir: filepath.Join(dir, "cache")})
	h2, tr2 := newTestRouterConv(t, "", nil, scad)
	tr2.Write(testtree.GokuRel+"/bracket.scad", "cube(20);")
	rec = get(t, h2, "/api/v1/project/asset?path="+url.QueryEscape(testtree.GokuRel)+"&file=bracket.scad")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body %s)", rec.Code, rec.Body.String())
	}
	if got := rec.Header().Get("Content-Type"); got != "model/stl" {
		t.Errorf("content-type = %q, want model/stl", got)
	}
	if rec.Body.String() != "STL!" {
		t.Errorf("body = %q, want the rendered bytes", rec.Body.String())
	}
}
