package library

import (
	"os"
	"path/filepath"
	"testing"
)

func TestFormat(t *testing.T) {
	tests := []struct{ name, want string }{
		{"model.stl", "stl"},
		{"MODEL.STL", "stl"},
		{"part.3mf", "3mf"},
		{"scene.glb", "glb"},
		{"scene.gltf", "gltf"},
		{"mesh.obj", "obj"},
		{"cad.step", "step"},
		{"print.chitubox", "chitubox"},
		{"print.lys", "lys"},
		{"scene.blend", "blend"},
		{"parametric.scad", "scad"},
		{"archive.zip", "zip"},
		{"cover.png", "png"},
		{"photo.JPG", "jpg"},
		{"photo.jpeg", "jpg"},
		{"photo.gif", "gif"},
		{"photo.webp", "webp"},
		{"info.md", "md"},
		{"notes.txt", "txt"},
		{"script.py", "unknown"},
		{"README", "unknown"},
		{"double.tar.gz", "unknown"},
	}
	for _, tc := range tests {
		if got := Format(tc.name); got != tc.want {
			t.Errorf("Format(%q) = %q, want %q", tc.name, got, tc.want)
		}
	}
}

func TestKind(t *testing.T) {
	tests := []struct{ format, want string }{
		{"stl", KindModel},
		{"3mf", KindModel},
		{"glb", KindModel},
		{"zip", KindModel},
		{"unknown", KindModel},
		{"png", KindImage},
		{"jpg", KindImage},
		{"gif", KindImage},
		{"webp", KindImage},
		{"blend", KindModel},
		{"scad", KindModel},
		{"md", KindDocument},
		{"txt", KindDocument},
	}
	for _, tc := range tests {
		if got := Kind(tc.format); got != tc.want {
			t.Errorf("Kind(%q) = %q, want %q", tc.format, got, tc.want)
		}
	}
}

// TestIsRenderableModelFormat pins the renderable vocabulary: browser-native
// formats plus BLEND, which is renderable through backend GLB conversion.
func TestIsRenderableModelFormat(t *testing.T) {
	for _, f := range []string{"stl", "obj", "3mf", "glb", "gltf", "blend", "scad"} {
		if !isRenderableModelFormat(f) {
			t.Errorf("isRenderableModelFormat(%q) = false, want true", f)
		}
	}
	for _, f := range []string{"step", "chitubox", "lys", "zip", "png", "gif", "md", "txt", "unknown"} {
		if isRenderableModelFormat(f) {
			t.Errorf("isRenderableModelFormat(%q) = true, want false", f)
		}
	}
}

func TestIsHidden(t *testing.T) {
	tests := []struct {
		name string
		want bool
	}{
		{".env", true},
		{".DS_Store", true},
		{"__pycache__", true},
		{".git", true},
		{"files", false},
		{"info.md", false},
		{"model.stl", false},
	}
	for _, tc := range tests {
		if got := isHidden(tc.name); got != tc.want {
			t.Errorf("isHidden(%q) = %v, want %v", tc.name, got, tc.want)
		}
	}
}

// TestIsProject builds both surveyed layouts plus category shapes on disk and
// checks the contents-derived classification.
func TestIsProject(t *testing.T) {
	base := t.TempDir()
	tests := []struct {
		name  string
		files []string // relative entries; trailing "/" makes a directory
		want  bool
	}{
		{name: "downloaded layout", files: []string{"info.md", "files/", "images/"}, want: true},
		{name: "downloaded without metadata", files: []string{"files/", "images/"}, want: true},
		{name: "hand-organised loose stl", files: []string{"goku.stl"}, want: true},
		{name: "hand-organised loose obj", files: []string{"adapter.obj"}, want: true},
		{name: "loose models plus subdirs", files: []string{"a.stl", "variant/"}, want: true},
		{name: "info.md alone", files: []string{"info.md"}, want: true},
		{name: "uppercase INFO.MD alone", files: []string{"INFO.MD"}, want: true},
		{name: "category of subdirs", files: []string{"Immolator/", "Procession/"}, want: false},
		{name: "images only", files: []string{"cover.png", "gallery-01.jpg"}, want: false},
		{name: "page.md is not info.md", files: []string{"page.md"}, want: false},
		{name: "hidden files only", files: []string{".env", ".DS_Store"}, want: false},
		{name: "empty", files: nil, want: false},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			dir := filepath.Join(base, tc.name)
			if err := os.MkdirAll(dir, 0o755); err != nil {
				t.Fatal(err)
			}
			for _, f := range tc.files {
				p := filepath.Join(dir, f)
				if len(f) > 0 && f[len(f)-1] == '/' {
					if err := os.MkdirAll(p, 0o755); err != nil {
						t.Fatal(err)
					}
					continue
				}
				if err := os.WriteFile(p, []byte("x"), 0o644); err != nil {
					t.Fatal(err)
				}
			}
			entries, err := visibleEntries(dir)
			if err != nil {
				t.Fatal(err)
			}
			if got := isProject(entries); got != tc.want {
				t.Errorf("isProject = %v, want %v", got, tc.want)
			}
		})
	}
}
