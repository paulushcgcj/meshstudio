package library

import (
	"context"
	"encoding/binary"
	"errors"
	"os"
	"path/filepath"
	"testing"

	"github.com/paulushcgcj/meshstudio/backend/internal/testtree"
)

func writeSTL(t *testing.T, data []byte) (string, int64) {
	t.Helper()
	p := filepath.Join(t.TempDir(), "model.stl")
	if err := os.WriteFile(p, data, 0o644); err != nil {
		t.Fatal(err)
	}
	return p, int64(len(data))
}

func TestInspectSTLBinary(t *testing.T) {
	p, size := writeSTL(t, testtree.ModelSTL)
	g, err := InspectSTL(context.Background(), p, size)
	if err != nil {
		t.Fatal(err)
	}
	if g.TriangleCount == nil || *g.TriangleCount != 2 {
		t.Fatalf("triangleCount = %v, want 2", g.TriangleCount)
	}
	// Fixture vertices span x [-2,10], y [0,5], z [0,4].
	if g.BoundingBoxMm == nil {
		t.Fatal("boundingBoxMm missing")
	}
	if bb := *g.BoundingBoxMm; bb.X != 12 || bb.Y != 5 || bb.Z != 4 {
		t.Errorf("bbox = %+v, want {12 5 4}", bb)
	}
}

// TestInspectSTLSolidHeaderBinary covers the classic trap: binary STLs whose
// 80-byte header begins with "solid". Exact size arithmetic must win over the
// prefix heuristic.
func TestInspectSTLSolidHeaderBinary(t *testing.T) {
	p, size := writeSTL(t, testtree.BinarySTLSolidHeader(
		testtree.Triangle{0, 0, 0, 10, 0, 0, 0, 5, 0},
		testtree.Triangle{-2, 3, 4, 0, 0, 0, 1, 1, 1},
	))
	g, err := InspectSTL(context.Background(), p, size)
	if err != nil {
		t.Fatal(err)
	}
	if g.TriangleCount == nil || *g.TriangleCount != 2 {
		t.Fatalf("triangleCount = %v, want 2", g.TriangleCount)
	}
}

func TestInspectSTLNonBinary(t *testing.T) {
	tests := []struct {
		name string
		data []byte
	}{
		{"ascii stl", []byte(testtree.ASCIISTL)},
		{"tiny file", []byte("solid x")},
		{"empty", nil},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			p, size := writeSTL(t, tc.data)
			g, err := InspectSTL(context.Background(), p, size)
			if err != nil {
				t.Fatalf("must not crash or error: %v", err)
			}
			if g.TriangleCount != nil || g.BoundingBoxMm != nil {
				t.Errorf("geometry = %+v, want none", g)
			}
		})
	}
}

func TestInspectSTLTruncatedAndCorrupt(t *testing.T) {
	full := testtree.ModelSTL

	t.Run("truncated tail", func(t *testing.T) {
		p, size := writeSTL(t, full[:len(full)-10])
		g, err := InspectSTL(context.Background(), p, size)
		if err != nil {
			t.Fatal(err)
		}
		if g.TriangleCount != nil {
			t.Errorf("triangleCount = %v, want nil for non-fitting size", g.TriangleCount)
		}
	})

	t.Run("declared count mismatch", func(t *testing.T) {
		data := append([]byte(nil), full...)
		binary.LittleEndian.PutUint32(data[80:84], 999)
		p, size := writeSTL(t, data)
		g, err := InspectSTL(context.Background(), p, size)
		if err != nil {
			t.Fatal(err)
		}
		if g.TriangleCount != nil {
			t.Errorf("triangleCount = %v, want nil on mismatch", g.TriangleCount)
		}
	})
}

func TestInspectSTLContextCanceled(t *testing.T) {
	p, size := writeSTL(t, testtree.ModelSTL)
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := InspectSTL(ctx, p, size); !errors.Is(err, context.Canceled) {
		t.Fatalf("err = %v, want context.Canceled", err)
	}
}
