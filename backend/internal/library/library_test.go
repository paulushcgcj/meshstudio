package library

import (
	"context"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"

	"github.com/paulushcgcj/meshstudio/backend/internal/testtree"
)

func newStandardRepo(t *testing.T) (*Repo, *testtree.Tree) {
	t.Helper()
	tr := testtree.Standard(t)
	repo, err := New(tr.Root(), []string{"mnemon"})
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	return repo, tr
}

func TestWithinBoundary(t *testing.T) {
	root := "/mnt/nas/STL"
	tests := []struct {
		path string
		want bool
	}{
		{"/mnt/nas/STL", true},
		{"/mnt/nas/STL/Household", true},
		// A naive strings.HasPrefix passes these; the separator-boundary
		// check must not.
		{"/mnt/nas/STLevil", false},
		{"/mnt/nas/STLevil/secret.txt", false},
		{"/mnt/nas/STL2/Household", false},
		{"/mnt/nas", false},
		{"/etc/passwd", false},
	}
	for _, tc := range tests {
		if got := within(root, tc.path); got != tc.want {
			t.Errorf("within(%q, %q) = %v, want %v", root, tc.path, got, tc.want)
		}
	}
}

func TestResolve(t *testing.T) {
	repo, tr := newStandardRepo(t)
	ctx := context.Background()
	tests := []struct {
		name    string
		rel     string
		wantErr error // nil means resolve succeeds
	}{
		{name: "root", rel: ""},
		{name: "category", rel: "Household"},
		{name: "leading and trailing slash", rel: "/Household/"},
		{name: "deep project", rel: testtree.NotepadRel},
		{name: "inside symlink stays legal", rel: "Root Link To Project"},
		{name: "parent traversal", rel: "..", wantErr: ErrInvalidPath},
		{name: "parent traversal with tail", rel: "../x", wantErr: ErrInvalidPath},
		{name: "embedded traversal", rel: "Household/../../etc", wantErr: ErrInvalidPath},
		{name: "dot component", rel: "Household/./x", wantErr: ErrInvalidPath},
		{name: "root env file", rel: ".env", wantErr: ErrInvalidPath},
		{name: "ds store", rel: ".DS_Store", wantErr: ErrInvalidPath},
		{name: "nested hidden", rel: "Household/.hidden", wantErr: ErrInvalidPath},
		{name: "absolute injection becomes relative miss", rel: "/etc/passwd", wantErr: fs.ErrNotExist},
		{name: "relative miss", rel: "etc", wantErr: fs.ErrNotExist},
		{name: "excluded scratch dir", rel: "mnemon", wantErr: fs.ErrNotExist},
		{name: "file inside excluded dir", rel: "mnemon/should-not-surface.stl", wantErr: fs.ErrNotExist},
		{name: "escaping symlink", rel: "escapelink.txt", wantErr: ErrInvalidPath},
		{name: "unknown", rel: "nope", wantErr: fs.ErrNotExist},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			abs, err := repo.resolve(ctx, tc.rel)
			if tc.wantErr == nil {
				if err != nil {
					t.Fatalf("resolve(%q): unexpected error %v", tc.rel, err)
				}
				if !within(repo.root, abs) {
					t.Fatalf("resolve(%q) = %q outside root", tc.rel, abs)
				}
				return
			}
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("resolve(%q) error = %v, want %v", tc.rel, err, tc.wantErr)
			}
			if err != nil && strings.Contains(err.Error(), tr.Root()) {
				t.Fatalf("error text leaks the absolute root: %v", err)
			}
		})
	}
}

// TestResolveSiblingPrefixEscape plants a symlink that a naive prefix check
// would accept: the target lives in a sibling directory whose name extends
// the root's name.
func TestResolveSiblingPrefixEscape(t *testing.T) {
	parent := t.TempDir()
	root := filepath.Join(parent, "STL")
	evilDir := filepath.Join(parent, "STLevil")
	for _, d := range []string{root, evilDir} {
		if err := os.MkdirAll(d, 0o755); err != nil {
			t.Fatal(err)
		}
	}
	secret := filepath.Join(evilDir, "secret.txt")
	if err := os.WriteFile(secret, []byte("outside"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(filepath.Join("..", "STLevil", "secret.txt"), filepath.Join(root, "evil.txt")); err != nil {
		t.Fatal(err)
	}
	repo, err := New(root, nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := repo.resolve(context.Background(), "evil.txt"); !errors.Is(err, ErrInvalidPath) {
		t.Fatalf("sibling-prefix symlink escape: err = %v, want ErrInvalidPath", err)
	}
}

func TestResolveRootGone(t *testing.T) {
	tr := testtree.New(t)
	tr.Write("x/y.stl", "y")
	repo, err := New(tr.Root(), nil)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.RemoveAll(tr.Root()); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.resolve(context.Background(), "x/y.stl"); !errors.Is(err, ErrRootGone) {
		t.Fatalf("err = %v, want ErrRootGone", err)
	}
}

func TestNewValidation(t *testing.T) {
	if _, err := New(filepath.Join(t.TempDir(), "missing"), nil); err == nil {
		t.Fatal("New on missing root must fail")
	}
	file := filepath.Join(t.TempDir(), "file")
	if err := os.WriteFile(file, []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	if _, err := New(file, nil); err == nil {
		t.Fatal("New on a file root must fail")
	}
}

func TestFolderRoot(t *testing.T) {
	repo, _ := newStandardRepo(t)
	node, err := repo.Folder(context.Background(), "", false)
	if err != nil {
		t.Fatal(err)
	}
	cats := map[string]CategoryNode{}
	for _, c := range node.Categories {
		cats[c.Name] = c
	}
	wantCats := []string{"Household", "Animes", "Cricut", "Warhammer 40.000"}
	if len(cats) != len(wantCats) {
		t.Fatalf("categories = %v, want %v", cats, wantCats)
	}
	for _, name := range wantCats {
		if _, ok := cats[name]; !ok {
			t.Errorf("missing category %q", name)
		}
	}
	// Counts are contents-derived: Household holds one downloaded project,
	// Warhammer holds one subcategory, Animes one subcategory.
	checks := map[string][2]int{ // name → {subcategoryCount, projectCount}
		"Household":        {0, 1},
		"Animes":           {1, 0},
		"Cricut":           {0, 1},
		"Warhammer 40.000": {1, 0},
	}
	for name, want := range checks {
		c := cats[name]
		if c.SubcategoryCount != want[0] || c.ProjectCount != want[1] {
			t.Errorf("%s counts = (%d,%d), want (%d,%d)", name, c.SubcategoryCount, c.ProjectCount, want[0], want[1])
		}
		if c.Path != "/"+name {
			t.Errorf("%s path = %q", name, c.Path)
		}
	}
	if len(node.Projects) != 1 || node.Projects[0].DesignID != "Plain Project" {
		t.Errorf("root projects = %+v, want the single Plain Project", node.Projects)
	}
	if len(node.Path) != 0 {
		t.Errorf("root trail = %v, want empty", node.Path)
	}
}

func TestFolderDepthAll(t *testing.T) {
	repo, _ := newStandardRepo(t)
	node, err := repo.Folder(context.Background(), "", true)
	if err != nil {
		t.Fatal(err)
	}
	var warhammer *CategoryNode
	for i, c := range node.Categories {
		if c.Name == "Warhammer 40.000" {
			warhammer = &node.Categories[i]
		}
	}
	if warhammer == nil {
		t.Fatal("Warhammer 40.000 missing")
	}
	if len(warhammer.Children.Categories) != 1 || warhammer.Children.Categories[0].Name != "Adeptus Sororitas" {
		t.Fatalf("warhammer children = %+v", warhammer.Children.Categories)
	}
	sororitas := warhammer.Children.Categories[0]
	if len(sororitas.Children.Projects) != 1 || sororitas.Children.Projects[0].DesignID != "Immolator" {
		t.Fatalf("sororitas projects = %+v", sororitas.Children.Projects)
	}
}

func TestFolderErrors(t *testing.T) {
	repo, _ := newStandardRepo(t)
	ctx := context.Background()
	if _, err := repo.Folder(ctx, "nope", false); !errors.Is(err, fs.ErrNotExist) {
		t.Errorf("unknown folder err = %v, want not-exist", err)
	}
	if _, err := repo.Folder(ctx, "download-tracker.md", false); !errors.Is(err, fs.ErrNotExist) {
		t.Errorf("file-as-folder err = %v, want not-exist", err)
	}
	if _, err := repo.Folder(ctx, "mnemon", false); !errors.Is(err, fs.ErrNotExist) {
		t.Errorf("excluded folder err = %v, want not-exist", err)
	}
}

func TestProjectSummaryDownloaded(t *testing.T) {
	repo, _ := newStandardRepo(t)
	s, err := repo.Project(context.Background(), testtree.NotepadRel)
	if err != nil {
		t.Fatal(err)
	}
	want := ProjectSummary{
		DesignID:  "2440822",
		Title:     "A6 Notepad for Ultimate DND Players Kit",
		Path:      "/" + testtree.NotepadRel,
		Platform:  "makerworld",
		Status:    "printed",
		Author:    "Some Maker (@some_maker)",
		Updated:   "2026-01-02",
		FileCount: 7, // info.md, page.md, 3 in files/, 2 in images/
		STLCount:  1,
		HasInfoMd: true,
		Featured:  true,
	}
	for _, check := range []struct{ name, got, want string }{
		{"designId", s.DesignID, want.DesignID},
		{"title", s.Title, want.Title},
		{"path", s.Path, want.Path},
		{"platform", s.Platform, want.Platform},
		{"status", s.Status, want.Status},
		{"author", s.Author, want.Author},
		{"updated", s.Updated, want.Updated},
	} {
		if check.got != check.want {
			t.Errorf("%s = %q, want %q", check.name, check.got, check.want)
		}
	}
	if s.FileCount != want.FileCount || s.STLCount != want.STLCount {
		t.Errorf("counts = (%d,%d), want (%d,%d)", s.FileCount, s.STLCount, want.FileCount, want.STLCount)
	}
	if !s.HasInfoMd || !s.Featured {
		t.Errorf("hasInfoMd/featured = %v/%v, want true/true", s.HasInfoMd, s.Featured)
	}
	if got := []string{"notebook", "dnd"}; len(s.Tags) != 2 || s.Tags[0] != got[0] || s.Tags[1] != got[1] {
		t.Errorf("tags = %v, want %v", s.Tags, got)
	}
	if s.SizeBytes <= 0 || s.SizeMB != round1MB(s.SizeBytes) {
		t.Errorf("size = %d B / %v MB, inconsistent", s.SizeBytes, s.SizeMB)
	}
}

func TestProjectSummaryHandOrganised(t *testing.T) {
	repo, _ := newStandardRepo(t)
	ctx := context.Background()

	goku, err := repo.Project(ctx, testtree.GokuRel)
	if err != nil {
		t.Fatal(err)
	}
	// No info.md and no " - digits" suffix: the folder name is the handle.
	if goku.DesignID != "Goku kamehameha" || goku.Title != "Goku kamehameha" {
		t.Errorf("goku id/title = %q/%q", goku.DesignID, goku.Title)
	}
	if goku.HasInfoMd || goku.Featured {
		t.Error("goku must report no metadata")
	}
	if goku.Platform != "local-cad" || goku.Status != "inbox" {
		t.Errorf("goku defaults = %q/%q", goku.Platform, goku.Status)
	}
	if !regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`).MatchString(goku.Updated) {
		t.Errorf("goku updated = %q, want mtime-derived YYYY-MM-DD", goku.Updated)
	}

	cricut, err := repo.Project(ctx, testtree.CricutRel)
	if err != nil {
		t.Fatal(err)
	}
	// designId order: no info.md → trailing " - <digits>" suffix wins.
	if cricut.DesignID != "3090732" {
		t.Errorf("cricut designId = %q, want 3090732", cricut.DesignID)
	}

	if _, err := repo.Project(ctx, "Household"); !errors.Is(err, ErrNotProject) {
		t.Errorf("category-as-project err = %v, want ErrNotProject", err)
	}
	if _, err := repo.Project(ctx, "nope"); !errors.Is(err, fs.ErrNotExist) {
		t.Errorf("missing project err = %v, want not-exist", err)
	}
}

func TestFiles(t *testing.T) {
	repo, _ := newStandardRepo(t)
	ctx := context.Background()

	files, err := repo.Files(ctx, testtree.NotepadRel, "all")
	if err != nil {
		t.Fatal(err)
	}
	byID := map[string]ProjectFile{}
	for _, f := range files {
		byID[f.ID] = f
	}
	stl, ok := byID["files/model.stl"]
	if !ok {
		t.Fatalf("model.stl missing from %v", byID)
	}
	if !stl.Renderable || stl.Format != "stl" || stl.Kind != KindModel {
		t.Errorf("stl = %+v, want renderable model", stl)
	}
	if stl.TriangleCount == nil || *stl.TriangleCount != 2 {
		t.Errorf("stl triangleCount = %v, want 2", stl.TriangleCount)
	}
	if stl.BoundingBoxMm == nil {
		t.Fatal("stl boundingBoxMm missing")
	}
	bb := *stl.BoundingBoxMm
	if bb.X != 12 || bb.Y != 5 || bb.Z != 4 {
		t.Errorf("bbox = %+v, want {12 5 4}", bb)
	}
	threeMF := byID["files/Notebook v1.3mf"]
	if !threeMF.Renderable || threeMF.Format != "3mf" || threeMF.Kind != KindModel {
		t.Errorf("3mf = %+v, want renderable model", threeMF)
	}
	if threeMF.TriangleCount != nil {
		t.Errorf("3mf triangleCount = %v, want nil (only STL inspected)", threeMF.TriangleCount)
	}
	pngFile := byID["images/cover.png"]
	if pngFile.Kind != KindImage || pngFile.WidthPx == nil || *pngFile.WidthPx != 2 || pngFile.HeightPx == nil || *pngFile.HeightPx != 3 {
		t.Errorf("png = %+v, want 2×3 image", pngFile)
	}
	if broken := byID["images/broken.jpg"]; broken.WidthPx != nil {
		t.Errorf("broken jpg dims = %v, want nil", broken.WidthPx)
	}
	if doc := byID["info.md"]; doc.Kind != KindDocument {
		t.Errorf("info.md kind = %q, want document", doc.Kind)
	}

	// Hidden files inside a project never surface.
	plainFiles, err := repo.Files(ctx, testtree.PlainRel, "all")
	if err != nil {
		t.Fatal(err)
	}
	for _, f := range plainFiles {
		if strings.Contains(f.ID, ".hidden-inside") {
			t.Errorf("hidden file leaked into listing: %+v", f)
		}
	}

	// ASCII STL: renderable per contract (STLLoader parses ASCII) but no
	// header geometry — and no crash.
	gokuFiles, err := repo.Files(ctx, testtree.GokuRel, "all")
	if err != nil {
		t.Fatal(err)
	}
	if len(gokuFiles) != 1 {
		t.Fatalf("goku files = %+v", gokuFiles)
	}
	if gokuFiles[0].TriangleCount != nil {
		t.Errorf("ascii triangleCount = %v, want nil", gokuFiles[0].TriangleCount)
	}

	// kind filters.
	models, err := repo.Files(ctx, testtree.NotepadRel, "3d")
	if err != nil {
		t.Fatal(err)
	}
	if len(models) != 3 {
		t.Errorf("kind=3d returned %d files, want 3", len(models))
	}
	for _, f := range models {
		if f.Kind != KindModel {
			t.Errorf("kind=3d leaked %+v", f)
		}
	}
	images, err := repo.Files(ctx, testtree.NotepadRel, "image")
	if err != nil {
		t.Fatal(err)
	}
	if len(images) != 2 {
		t.Errorf("kind=image returned %d files, want 2", len(images))
	}
	if _, err := repo.Files(ctx, testtree.NotepadRel, "bogus"); !errors.Is(err, ErrInvalidQuery) {
		t.Errorf("kind=bogus err = %v, want ErrInvalidQuery", err)
	}
}

func TestInfoDoc(t *testing.T) {
	repo, _ := newStandardRepo(t)
	ctx := context.Background()

	info, err := repo.InfoDoc(ctx, testtree.NotepadRel, "info")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(string(info), "---") || !strings.Contains(string(info), "design_id: 2440822") {
		t.Errorf("info.md = %q", info)
	}
	page, err := repo.InfoDoc(ctx, testtree.NotepadRel, "page")
	if err != nil {
		t.Fatal(err)
	}
	// page.md is its own document, never conflated with info.md.
	if string(page) != "# Page two\n" {
		t.Errorf("page.md = %q", page)
	}
	if _, err := repo.InfoDoc(ctx, testtree.PlainRel, "info"); !errors.Is(err, ErrNoInfo) {
		t.Errorf("missing info err = %v, want ErrNoInfo", err)
	}
	if _, err := repo.InfoDoc(ctx, testtree.NotepadRel, "bogus"); !errors.Is(err, ErrInvalidQuery) {
		t.Errorf("bogus doc err = %v, want ErrInvalidQuery", err)
	}
}

// TestInfoDocCaseInsensitive covers the survey's `find -iname info.md`: the
// document's casing is not guaranteed.
func TestInfoDocCaseInsensitive(t *testing.T) {
	tr := testtree.New(t)
	tr.Write("Weird Case/INFO.MD", "---\ndesign_id: 42\n---\nbody")
	tr.Write("Weird Case/model.stl", testtree.ASCIISTL)
	repo, err := New(tr.Root(), nil)
	if err != nil {
		t.Fatal(err)
	}
	data, err := repo.InfoDoc(context.Background(), "Weird Case", "info")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(data), "design_id: 42") {
		t.Errorf("INFO.MD not resolved case-insensitively: %q", data)
	}
	s, err := repo.Project(context.Background(), "Weird Case")
	if err != nil {
		t.Fatal(err)
	}
	if !s.HasInfoMd || s.DesignID != "42" {
		t.Errorf("summary = %+v, want hasInfoMd with designId 42", s)
	}
}

func TestAssembly(t *testing.T) {
	repo, _ := newStandardRepo(t)
	ctx := context.Background()
	raw, err := repo.Assembly(ctx, testtree.PlainRel)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(raw), "buildPlateMm") {
		t.Errorf("assembly = %q", raw)
	}
	if _, err := repo.Assembly(ctx, testtree.NotepadRel); !errors.Is(err, ErrNoAssembly) {
		t.Errorf("missing assembly err = %v, want ErrNoAssembly", err)
	}
}

func TestMeta(t *testing.T) {
	repo, _ := newStandardRepo(t)
	ctx := context.Background()
	m, err := repo.Meta(ctx, testtree.NotepadRel)
	if err != nil {
		t.Fatal(err)
	}
	if m.DesignID != "2440822" || m.Domain != "3d-printing" || m.InstanceID != "inst-1" ||
		m.SourceURL != "https://makerworld.com/en/models/2440822" || m.Status != "printed" {
		t.Errorf("meta = %+v", m)
	}
	goku, err := repo.Meta(ctx, testtree.GokuRel)
	if err != nil {
		t.Fatal(err)
	}
	if goku.Domain != "" || goku.Platform != "local-cad" || goku.DesignID != "Goku kamehameha" {
		t.Errorf("goku meta = %+v", goku)
	}
}

func TestAsset(t *testing.T) {
	repo, tr := newStandardRepo(t)
	ctx := context.Background()

	f, st, err := repo.Asset(ctx, testtree.NotepadRel, "files/model.stl")
	if err != nil {
		t.Fatal(err)
	}
	f.Close()
	if !st.Mode().IsRegular() || st.Size() != int64(len(testtree.ModelSTL)) {
		t.Errorf("asset stat = %+v", st)
	}

	tests := []struct {
		name    string
		rel     string
		file    string
		wantErr error
	}{
		{"root env file", "", ".env", ErrInvalidPath},
		{"project env file", testtree.NotepadRel, ".env", ErrInvalidPath},
		{"traversal to env", testtree.NotepadRel, "../../.env", ErrInvalidPath},
		{"hidden inside project", testtree.PlainRel, ".hidden-inside.stl", ErrInvalidPath},
		{"escaping symlink via traversal", testtree.PlainRel, "../escapelink.txt", ErrInvalidPath},
		{"directory is not an asset", testtree.NotepadRel, "files", ErrNotFile},
		{"missing file", testtree.NotepadRel, "nope.stl", fs.ErrNotExist},
		{"absolute injection", testtree.PlainRel, "/etc/passwd", fs.ErrNotExist},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			f, _, err := repo.Asset(ctx, tc.rel, tc.file)
			if f != nil {
				f.Close()
			}
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("Asset(%q, %q) err = %v, want %v", tc.rel, tc.file, err, tc.wantErr)
			}
			if err != nil && strings.Contains(err.Error(), tr.Root()) {
				t.Fatalf("error text leaks the absolute root: %v", err)
			}
		})
	}
}

func TestTopLevelCount(t *testing.T) {
	repo, _ := newStandardRepo(t)
	n, err := repo.TopLevelCount(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	// 4 categories + Plain Project; mnemon excluded, files and symlinks not
	// counted.
	if n != 5 {
		t.Errorf("TopLevelCount = %d, want 5", n)
	}
}

func TestFilesPage(t *testing.T) {
	repo, _ := newStandardRepo(t)
	ctx := context.Background()

	// Notepad has 7 files total; limit 3 should paginate.
	page1, err := repo.FilesPage(ctx, testtree.NotepadRel, "all", 0, 3)
	if err != nil {
		t.Fatal(err)
	}
	if len(page1.Items) != 3 {
		t.Fatalf("page1 items = %d, want 3", len(page1.Items))
	}
	if page1.NextCursor == nil || *page1.NextCursor != "3" {
		t.Fatalf("page1 nextCursor = %v, want 3", page1.NextCursor)
	}
	if page1.Total != nil {
		t.Fatalf("page1 total = %v, want nil", *page1.Total)
	}
	if page1.Truncated {
		t.Fatal("page1 truncated = true")
	}
	// Enrichment is present on the page.
	byID := map[string]ProjectFile{}
	for _, f := range page1.Items {
		byID[f.ID] = f
	}
	if stl, ok := byID["files/model.stl"]; !ok || stl.TriangleCount == nil || *stl.TriangleCount != 2 {
		t.Fatalf("paged stl = %+v", byID["files/model.stl"])
	}

	page2, err := repo.FilesPage(ctx, testtree.NotepadRel, "all", 3, 3)
	if err != nil {
		t.Fatal(err)
	}
	if len(page2.Items) != 3 {
		t.Fatalf("page2 items = %d, want 3", len(page2.Items))
	}
	if page2.NextCursor == nil || *page2.NextCursor != "6" {
		t.Fatalf("page2 nextCursor = %v, want 6", page2.NextCursor)
	}

	page3, err := repo.FilesPage(ctx, testtree.NotepadRel, "all", 6, 3)
	if err != nil {
		t.Fatal(err)
	}
	if len(page3.Items) != 1 {
		t.Fatalf("page3 items = %d, want 1", len(page3.Items))
	}
	if page3.NextCursor != nil {
		t.Fatalf("page3 nextCursor = %v, want nil", *page3.NextCursor)
	}

	// Combined pages equal full listing in the same order.
	full, err := repo.Files(ctx, testtree.NotepadRel, "all")
	if err != nil {
		t.Fatal(err)
	}
	var gotIDs, wantIDs []string
	for _, f := range full {
		wantIDs = append(wantIDs, f.ID)
	}
	for _, p := range []*FileListing{page1, page2, page3} {
		for _, f := range p.Items {
			gotIDs = append(gotIDs, f.ID)
		}
	}
	if strings.Join(gotIDs, ",") != strings.Join(wantIDs, ",") {
		t.Fatalf("paged ids = %v, want %v", gotIDs, wantIDs)
	}

	// Offset beyond end.
	empty, err := repo.FilesPage(ctx, testtree.NotepadRel, "all", 100, 3)
	if err != nil {
		t.Fatal(err)
	}
	if len(empty.Items) != 0 || empty.NextCursor != nil || empty.Truncated {
		t.Fatalf("empty page = %+v", empty)
	}
}

func TestFilesPageKindFilter(t *testing.T) {
	repo, _ := newStandardRepo(t)
	ctx := context.Background()

	page1, err := repo.FilesPage(ctx, testtree.NotepadRel, "3d", 0, 2)
	if err != nil {
		t.Fatal(err)
	}
	if len(page1.Items) != 2 {
		t.Fatalf("items = %d, want 2", len(page1.Items))
	}
	if page1.NextCursor == nil || *page1.NextCursor != "2" {
		t.Fatalf("nextCursor = %v, want 2", page1.NextCursor)
	}
	for _, f := range page1.Items {
		if f.Kind != KindModel {
			t.Fatalf("kind filter leaked %+v", f)
		}
	}
	page2, err := repo.FilesPage(ctx, testtree.NotepadRel, "3d", 2, 2)
	if err != nil {
		t.Fatal(err)
	}
	if len(page2.Items) != 1 || page2.NextCursor != nil {
		t.Fatalf("page2 = items:%d next:%v", len(page2.Items), page2.NextCursor)
	}
}

// TestImageDimensionsGifWebP covers the A5 probes: gif via the stdlib
// DecodeConfig registration, webp via the hand-rolled RIFF header reader.
func TestImageDimensionsGifWebP(t *testing.T) {
	dir := t.TempDir()

	gifPath := filepath.Join(dir, "anim.gif")
	if err := os.WriteFile(gifPath, testtree.GIF(640, 480), 0o644); err != nil {
		t.Fatal(err)
	}
	if w, h, ok := imageDimensions("gif", gifPath); !ok || w != 640 || h != 480 {
		t.Errorf("gif = (%d,%d,%v), want (640,480,true)", w, h, ok)
	}

	webpPath := filepath.Join(dir, "still.webp")
	if err := os.WriteFile(webpPath, testtree.WebPVP8X(1920, 1080), 0o644); err != nil {
		t.Fatal(err)
	}
	if w, h, ok := imageDimensions("webp", webpPath); !ok || w != 1920 || h != 1080 {
		t.Errorf("webp = (%d,%d,%v), want (1920,1080,true)", w, h, ok)
	}

	// Junk with a plausible extension must not report dimensions.
	junkPath := filepath.Join(dir, "junk.webp")
	if err := os.WriteFile(junkPath, []byte("not a riff file at all....."), 0o644); err != nil {
		t.Fatal(err)
	}
	if _, _, ok := imageDimensions("webp", junkPath); ok {
		t.Error("junk webp reported dimensions")
	}
}
