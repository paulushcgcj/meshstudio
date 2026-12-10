// Package testtree builds synthetic model-library fixtures under t.TempDir().
// The shapes mirror the measured library survey — downloaded vs hand-organised
// projects, hidden secrets, scratch dirs, escaping symlinks — so tests never
// touch the real NAS, which may be unmounted in CI and is 169 GB regardless.
package testtree

import (
	"bytes"
	"encoding/binary"
	"image"
	"image/png"
	"os"
	"path/filepath"
	"testing"
)

// Tree is a synthetic library rooted in a fresh t.TempDir().
type Tree struct {
	t    *testing.T
	root string
}

// New creates an empty tree.
func New(t *testing.T) *Tree {
	t.Helper()
	return &Tree{t: t, root: t.TempDir()}
}

// Root returns the absolute fixture root.
func (tr *Tree) Root() string { return tr.root }

// Path maps a slash-relative fixture path to an absolute path.
func (tr *Tree) Path(rel string) string {
	return filepath.Join(tr.root, filepath.FromSlash(rel))
}

// Write creates a text file (and its parent directories).
func (tr *Tree) Write(rel, content string) {
	tr.t.Helper()
	tr.WriteBytes(rel, []byte(content))
}

// WriteBytes creates a binary file (and its parent directories).
func (tr *Tree) WriteBytes(rel string, data []byte) {
	tr.t.Helper()
	abs := tr.Path(rel)
	if err := os.MkdirAll(filepath.Dir(abs), 0o755); err != nil {
		tr.t.Fatalf("testtree mkdir: %v", err)
	}
	if err := os.WriteFile(abs, data, 0o644); err != nil {
		tr.t.Fatalf("testtree write %s: %v", rel, err)
	}
}

// Outside writes a file into a separate temp directory (outside the root) and
// returns its absolute path — the target for escaping-symlink tests.
func (tr *Tree) Outside(name, content string) string {
	tr.t.Helper()
	dir := tr.t.TempDir()
	abs := filepath.Join(dir, name)
	if err := os.WriteFile(abs, []byte(content), 0o644); err != nil {
		tr.t.Fatalf("testtree outside write: %v", err)
	}
	return abs
}

// Symlink creates a symlink at the fixture-relative path pointing to target.
func (tr *Tree) Symlink(target, rel string) {
	tr.t.Helper()
	abs := tr.Path(rel)
	if err := os.MkdirAll(filepath.Dir(abs), 0o644|os.ModeDir|0o755); err != nil {
		tr.t.Fatalf("testtree mkdir for symlink: %v", err)
	}
	if err := os.Symlink(target, abs); err != nil {
		tr.t.Fatalf("testtree symlink %s: %v", rel, err)
	}
}

// Triangle is one binary-STL triangle: three vertices of three float32s.
type Triangle = [9]float32

// BinarySTL builds a valid binary STL (80-byte header, uint32 count, 50-byte
// records with zero normals and attribute bytes).
func BinarySTL(triangles ...Triangle) []byte {
	buf := new(bytes.Buffer)
	header := make([]byte, 80)
	copy(header, []byte("test binary stl"))
	buf.Write(header)
	_ = binary.Write(buf, binary.LittleEndian, uint32(len(triangles)))
	for _, t := range triangles {
		var normal [3]float32
		_ = binary.Write(buf, binary.LittleEndian, normal)
		_ = binary.Write(buf, binary.LittleEndian, t)
		_ = binary.Write(buf, binary.LittleEndian, uint16(0))
	}
	return buf.Bytes()
}

// BinarySTLSolidHeader builds a binary STL whose header begins with "solid",
// the common case that breaks naive ASCII detection.
func BinarySTLSolidHeader(triangles ...Triangle) []byte {
	data := BinarySTL(triangles...)
	copy(data, []byte("solid made by a slicer that lies"))
	return data
}

// ASCIISTL is a minimal valid ASCII STL; the parser must skip it, not crash.
const ASCIISTL = `solid ascii-test
  facet normal 0 0 1
    outer loop
      vertex 0 0 0
      vertex 10 0 0
      vertex 0 5 0
    endloop
  endfacet
endsolid ascii-test
`

// PNG encodes a real w×h PNG so image.DecodeConfig succeeds.
func PNG(w, h int) []byte {
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		panic(err) // unreachable with RGBA source
	}
	return buf.Bytes()
}

// GIF builds a GIF header with the given logical screen size. DecodeConfig
// reads only this header, so no frames are needed for dimension tests.
func GIF(w, h int) []byte {
	head := []byte("GIF89a")
	head = append(head, byte(w), byte(w>>8), byte(h), byte(h>>8), 0, 0, 0)
	return head
}

// WebPVP8X builds a minimal VP8X-extended WebP header declaring w×h. Like the
// GIF helper this exists for the header-only dimension probe.
func WebPVP8X(w, h int) []byte {
	body := []byte{}
	body = append(body, "VP8X"...)
	body = append(body, 10, 0, 0, 0) // chunk size
	body = append(body, 0)           // flags
	body = append(body, 0, 0, 0)     // reserved
	body = append(body, byte(w-1), byte((w-1)>>8), byte((w-1)>>16))
	body = append(body, byte(h-1), byte((h-1)>>8), byte((h-1)>>16))
	out := []byte("RIFF")
	size := uint32(4 + len(body))
	out = append(out, byte(size), byte(size>>8), byte(size>>16), byte(size>>24))
	out = append(out, "WEBP"...)
	return append(out, body...)
}

// InfoMD is downloaded-project frontmatter matching the surveyed shape.
const InfoMD = `---
type: source
status: printed
domain: ['3d-printing']
source_platform: makerworld
source_title: "A6 Notepad for Ultimate DND Players Kit"
source_author: "Some Maker (@some_maker)"
source_published: "2025-11-01"
source_accessed: "2025-12-01"
created: "2025-12-02"
updated: "2026-01-02"
design_id: 2440822
instance_id: inst-1
source_url: https://makerworld.com/en/models/2440822
tags: ["notebook", "dnd"]
---

# A6 Notepad

Body text here.
`

// NotepadRel is the root-relative path of the downloaded fixture project.
const NotepadRel = "Household/A6 Notepad for Ultimate DND Players Kit"

// GokuRel is a hand-organised project two category levels deep (ASCII STL,
// folder name is the only designId handle).
const GokuRel = "Animes/Dragon Ball/Goku kamehameha"

// CricutRel is a hand-organised project whose folder name carries the
// " - <digits>" designId suffix.
const CricutRel = "Cricut/Cricut Maker Pen Adapter Collet (Sharpie) - 3090732"

// PlainRel is a root-level project with an assembly declaration.
const PlainRel = "Plain Project"

// ModelSTL is the two-triangle binary STL used across fixtures.
// Vertices span x [-2,10], y [0,5], z [0,4] → extents 12 × 5 × 4 mm.
var ModelSTL = BinarySTL(
	Triangle{0, 0, 0, 10, 0, 0, 0, 5, 0},
	Triangle{-2, 3, 4, 0, 0, 0, 1, 1, 1},
)

// Standard builds the reference library: both project layouts, variable
// depth, an excluded scratch dir, root secrets, and both symlink flavours.
func Standard(t *testing.T) *Tree {
	tr := New(t)

	// Root secrets and tooling leftovers — never listed, never served.
	tr.Write(".env", "MAKERWORLD_TOKEN=not-a-real-token\n")
	tr.Write(".DS_Store", "junk")
	tr.Write("download-tracker.md", "# tracker")
	tr.Write("__pycache__/downloader.pyc", "junk")

	// Excluded scratch dir with a file that must never surface.
	tr.Write("mnemon/should-not-surface.stl", "junk")

	// Downloaded project: files/ + images/ + info.md + page.md.
	tr.Write(NotepadRel+"/info.md", InfoMD)
	tr.Write(NotepadRel+"/page.md", "# Page two\n")
	tr.WriteBytes(NotepadRel+"/files/model.stl", ModelSTL)
	tr.Write(NotepadRel+"/files/Notebook v1.3mf", "3mf-placeholder")
	tr.Write(NotepadRel+"/files/Notebook.step", "ISO-10303-21;")
	tr.WriteBytes(NotepadRel+"/images/cover.png", PNG(2, 3))
	tr.Write(NotepadRel+"/images/broken.jpg", "not really a jpeg")

	// Category → subcategory → hand-organised project with an ASCII STL.
	tr.Write(GokuRel+"/goku.stl", ASCIISTL)

	// Hand-organised project named with the " - <digits>" id suffix.
	tr.Write(CricutRel+"/adapter.obj", "v 0 0 0\n")

	// Category whose subcategory holds a project.
	tr.WriteBytes("Warhammer 40.000/Adeptus Sororitas/Immolator/immolator.stl", ModelSTL)

	// Root-level project whose folder name is its only id, plus assembly.
	tr.WriteBytes(PlainRel+"/plain.stl", ModelSTL)
	tr.Write(PlainRel+"/.hidden-inside.stl", "must never surface")
	tr.Write(PlainRel+"/assembly.json", `{"designId":"Plain Project","buildPlateMm":{"x":256,"y":256},"units":"mm","parts":[],"defaults":{"snapMm":5,"xyContourCompensationMm":0.1}}`)

	// Symlinks: one escaping the root (attack), one staying inside (legal).
	outside := tr.Outside("secret.txt", "outside the library")
	tr.Symlink(outside, "escapelink.txt")
	tr.Symlink(tr.Path(PlainRel), "Root Link To Project")

	return tr
}
