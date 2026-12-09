package library

import (
	"bufio"
	"bytes"
	"context"
	"encoding/binary"
	"errors"
	"io"
	"math"
	"os"
)

// Vec3 is a millimetre extent along each axis.
type Vec3 struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
	Z float64 `json:"z"`
}

// Geometry holds the facts derivable from an STL without loading it into
// memory. Nil fields mean "not parsed" and are omitted from JSON, matching
// the contract's nullable triangleCount/boundingBoxMm.
type Geometry struct {
	TriangleCount *int64 `json:"triangleCount,omitempty"`
	BoundingBoxMm *Vec3  `json:"boundingBoxMm,omitempty"`
}

const (
	binarySTLHeaderSize = 84
	binarySTLRecordSize = 50
	// bboxFileSizeCap bounds how large an STL may be and still get its
	// bounding box streamed: the scan is constant-memory but O(size) I/O, and
	// the library lives on a NAS — huge meshes report triangle count only.
	bboxFileSizeCap = 32 << 20
)

// InspectSTL derives the triangle count from the binary header
// ((size-84)/50 records) and streams the vertex records through a fixed
// buffer for the bounding box. ASCII STLs are detected and skipped without
// crashing: a file counts as binary only when its size fits the record layout
// exactly and the declared count matches, which also disambiguates the common
// case of binary files whose 80-byte header begins with "solid".
func InspectSTL(ctx context.Context, path string, size int64) (*Geometry, error) {
	g := &Geometry{}
	if size < binarySTLHeaderSize {
		return g, nil
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()

	var header [binarySTLHeaderSize]byte
	if _, err := io.ReadFull(f, header[:]); err != nil {
		if errors.Is(err, io.EOF) || errors.Is(err, io.ErrUnexpectedEOF) {
			return g, nil
		}
		return nil, err
	}
	declared := binary.LittleEndian.Uint32(header[80:84])
	records := (size - binarySTLHeaderSize) / binarySTLRecordSize
	if (size-binarySTLHeaderSize)%binarySTLRecordSize != 0 || int64(declared) != records {
		// ASCII STL, truncated binary, or junk — report no geometry rather
		// than guess.
		return g, nil
	}
	tris := int64(declared)
	g.TriangleCount = &tris
	if size > bboxFileSizeCap || tris == 0 {
		return g, nil
	}
	if err := streamBoundingBox(ctx, f, tris, g); err != nil {
		if errors.Is(err, io.EOF) || errors.Is(err, io.ErrUnexpectedEOF) {
			return g, nil // truncated tail: keep the triangle count
		}
		return nil, err
	}
	return g, nil
}

func streamBoundingBox(ctx context.Context, f *os.File, tris int64, g *Geometry) error {
	br := bufio.NewReaderSize(f, 64<<10)
	var rec [binarySTLRecordSize]byte
	var min, max [3]float32
	seen := false
	for i := int64(0); i < tris; i++ {
		if i%8192 == 0 {
			if err := ctx.Err(); err != nil {
				return err
			}
		}
		if _, err := io.ReadFull(br, rec[:]); err != nil {
			return err
		}
		for v := 0; v < 3; v++ {
			off := 12 + v*12
			x := math.Float32frombits(binary.LittleEndian.Uint32(rec[off : off+4]))
			y := math.Float32frombits(binary.LittleEndian.Uint32(rec[off+4 : off+8]))
			z := math.Float32frombits(binary.LittleEndian.Uint32(rec[off+8 : off+12]))
			if math.IsNaN(float64(x)) || math.IsNaN(float64(y)) || math.IsNaN(float64(z)) {
				continue
			}
			if !seen {
				min = [3]float32{x, y, z}
				max = [3]float32{x, y, z}
				seen = true
				continue
			}
			if x < min[0] {
				min[0] = x
			}
			if x > max[0] {
				max[0] = x
			}
			if y < min[1] {
				min[1] = y
			}
			if y > max[1] {
				max[1] = y
			}
			if z < min[2] {
				min[2] = z
			}
			if z > max[2] {
				max[2] = z
			}
		}
	}
	if seen {
		g.BoundingBoxMm = &Vec3{
			X: round2(float64(max[0] - min[0])),
			Y: round2(float64(max[1] - min[1])),
			Z: round2(float64(max[2] - min[2])),
		}
	}
	return nil
}

// isASCIISTL is a cheap prefix check kept for tests and future use: a genuine
// ASCII STL starts with "solid" and mentions "facet" early.
func isASCIISTL(head []byte) bool {
	return bytes.HasPrefix(head, []byte("solid")) && bytes.Contains(head, []byte("facet"))
}

func round2(v float64) float64 { return math.Round(v*100) / 100 }
