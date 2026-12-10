package convert

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// stubBlender writes a fixture script that behaves like Blender's CLI: the
// path after `--` receives the exported bytes.
func stubBlender(t *testing.T, body string) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "fake-blender")
	if err := os.WriteFile(path, []byte(body), 0o755); err != nil {
		t.Fatal(err)
	}
	return path
}

const writesOutStub = `#!/bin/sh
for last in "$@"; do :; done
printf 'GLBDATA' > "$last"
`

func TestGLBConvertsAndCaches(t *testing.T) {
	// Counter sidecar: the stub bumps it on every run so cache hits are visible.
	dir := t.TempDir()
	countFile := filepath.Join(dir, "runs")
	stub := stubBlender(t, `#!/bin/sh
for last in "$@"; do :; done
printf x >> `+countFile+`
printf 'GLBDATA' > "$last"
`)
	c := New(Options{Bin: stub, Dir: filepath.Join(dir, "cache")})

	src := filepath.Join(dir, "model.blend")
	if err := os.WriteFile(src, []byte("blend"), 0o644); err != nil {
		t.Fatal(err)
	}
	st, err := os.Stat(src)
	if err != nil {
		t.Fatal(err)
	}

	out1, err := c.GLB(context.Background(), src, st.ModTime(), st.Size())
	if err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(out1)
	if err != nil || string(data) != "GLBDATA" {
		t.Fatalf("converted = %q, err %v", data, err)
	}

	if _, err := c.GLB(context.Background(), src, st.ModTime(), st.Size()); err != nil {
		t.Fatal(err)
	}
	runs, err := os.ReadFile(countFile)
	if err != nil {
		t.Fatal(err)
	}
	if len(runs) != 1 {
		t.Errorf("blender ran %d times, want 1 (cache must serve the second call)", len(runs))
	}
}

func TestGLBUnavailable(t *testing.T) {
	c := New(Options{Bin: filepath.Join(t.TempDir(), "missing-blender"), Dir: t.TempDir()})
	if c.Available() {
		t.Fatal("Available() = true for a missing binary")
	}
	_, err := c.GLB(context.Background(), "/nope/whatever.blend", time.Time{}, 1)
	if !errors.Is(err, ErrUnavailable) {
		t.Errorf("err = %v, want ErrUnavailable", err)
	}
}

func TestGLBFailurePropagates(t *testing.T) {
	stub := stubBlender(t, "#!/bin/sh\necho kaboom >&2\nexit 3\n")
	c := New(Options{Bin: stub, Dir: t.TempDir()})
	dir := t.TempDir()
	src := filepath.Join(dir, "model.blend")
	if err := os.WriteFile(src, []byte("blend"), 0o644); err != nil {
		t.Fatal(err)
	}
	_, err := c.GLB(context.Background(), src, time.Now(), 5)
	if !errors.Is(err, ErrFailed) {
		t.Fatalf("err = %v, want ErrFailed", err)
	}
	if !strings.Contains(err.Error(), "kaboom") {
		t.Errorf("err = %v, want stderr tail included", err)
	}

	// A stub that succeeds but writes nothing must also fail (empty output).
	quiet := stubBlender(t, "#!/bin/sh\nexit 0\n")
	c2 := New(Options{Bin: quiet, Dir: t.TempDir()})
	if _, err := c2.GLB(context.Background(), src, time.Now(), 5); !errors.Is(err, ErrFailed) {
		t.Errorf("empty output err = %v, want ErrFailed", err)
	}
}

func TestCacheKeyTracksSourceIdentity(t *testing.T) {
	dir := t.TempDir()
	src := filepath.Join(dir, "model.blend")
	if err := os.WriteFile(src, []byte("blend"), 0o644); err != nil {
		t.Fatal(err)
	}
	now := time.Now()
	k1 := cacheKey(src, now, 5)
	k2 := cacheKey(src, now.Add(time.Second), 5)
	k3 := cacheKey(src, now, 6)
	if k1 == k2 || k1 == k3 {
		t.Errorf("cache key must change with mtime/size: %s %s %s", k1, k2, k3)
	}
	if k1 != cacheKey(src, now, 5) {
		t.Error("cache key must be stable for the same identity")
	}
}

func TestScadSTLConversion(t *testing.T) {
	dir := t.TempDir()
	stub := stubBlender(t, `#!/bin/sh
prev=""
for a in "$@"; do
  if [ "$prev" = "-o" ]; then printf 'STLBYTES' > "$a"; fi
  prev="$a"
done
`)
	c := NewScad(Options{Bin: stub, Dir: filepath.Join(dir, "cache")})
	if c.timeout != DefaultScadTimeout {
		t.Errorf("default scad timeout = %v, want %v", c.timeout, DefaultScadTimeout)
	}

	src := filepath.Join(dir, "part.scad")
	if err := os.WriteFile(src, []byte("cube(10);"), 0o644); err != nil {
		t.Fatal(err)
	}
	st, err := os.Stat(src)
	if err != nil {
		t.Fatal(err)
	}

	out, err := c.STL(context.Background(), src, st.ModTime(), st.Size())
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasSuffix(out, ".stl") {
		t.Errorf("output = %q, want an .stl path", out)
	}
	data, err := os.ReadFile(out)
	if err != nil || string(data) != "STLBYTES" {
		t.Fatalf("converted = %q, err %v", data, err)
	}

	// Explicit timeout still overrides.
	fast := NewScad(Options{Bin: stub, Dir: dir, Timeout: 5 * time.Second})
	if fast.timeout != 5*time.Second {
		t.Errorf("timeout override = %v, want 5s", fast.timeout)
	}
}
