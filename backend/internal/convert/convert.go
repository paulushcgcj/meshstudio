// Package convert turns Blender .blend sources into GLB bytes the browser can
// render. The library itself stays read-only: converted files live in a
// separate cache directory, never next to the originals.
//
// Two run modes:
//
//   - Local: exec the Blender binary directly (BlenderBin on PATH or absolute).
//   - Docker sandbox: when Image is set, run Blender in a container with no
//     network, memory/CPU/pid caps, the source directory mounted read-only and
//     only the cache directory writable. .blend files can carry embedded
//     Python, so treat every conversion as untrusted input.
//
// Both modes pass --disable-autoexec so scripts stored inside the .blend never
// run; the glTF export happens through our own script instead.
//
// debt: container image build/CI and durable failure markers — revisit when
// the services deploy separately (see plan INDEX follow-ups).
package convert

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"sync"
	"time"
)

// ErrUnavailable means no converter (binary or docker mode) could be found.
var ErrUnavailable = errors.New("blender converter unavailable")

// ErrFailed means the conversion ran but did not produce a GLB.
var ErrFailed = errors.New("blend conversion failed")

// DefaultTimeout bounds one Blender invocation; large scenes take a while,
// but nothing legitimate beats two minutes here.
const DefaultTimeout = 120 * time.Second

// Options configures a Converter.
type Options struct {
	// Bin is the Blender executable (name on PATH or absolute path).
	// Empty means "blender". Ignored when Image is set.
	Bin string
	// Image is the sandbox image built from deploy/blender (ENTRYPOINT
	// blender). When set, conversions run in Docker instead of locally.
	Image string
	// Dir is the cache directory for converted GLBs. Empty means the OS
	// user cache directory under meshstudio/convert.
	Dir string
	// Timeout bounds one Blender invocation. Zero means DefaultTimeout.
	Timeout time.Duration
}

// glbExportScript runs inside Blender's Python. Both modes deliver the output
// path after `--` (the guide's convention); sys.argv keeps it quoting-safe.
const glbExportScript = `import sys, bpy
out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_yup=True)
`

// Converter caches .blend -> .glb conversions on disk, keyed by content
// identity (path, mtime, size) so an edited .blend reconverts automatically.
type Converter struct {
	bin     string
	image   string
	dir     string
	timeout time.Duration

	mu    sync.Mutex
	locks map[string]*sync.Mutex
}

// New builds a Converter from Options, applying defaults.
func New(opts Options) *Converter {
	bin := opts.Bin
	if bin == "" {
		bin = "blender"
	}
	dir := opts.Dir
	if dir == "" {
		if base, err := os.UserCacheDir(); err == nil {
			dir = filepath.Join(base, "meshstudio", "convert")
		} else {
			dir = filepath.Join(os.TempDir(), "meshstudio-convert")
		}
	}
	timeout := opts.Timeout
	if timeout <= 0 {
		timeout = DefaultTimeout
	}
	return &Converter{bin: bin, image: opts.Image, dir: dir, timeout: timeout, locks: map[string]*sync.Mutex{}}
}

// Available reports whether a converter can run right now. Checked per request
// so installing Blender (or the sandbox image) needs no server restart.
func (c *Converter) Available() bool {
	probe := c.bin
	if c.image != "" {
		probe = "docker"
	}
	_, err := exec.LookPath(probe)
	return err == nil
}

// GLB returns a path to GLB bytes converted from blendPath, converting on
// first use and serving from the cache afterwards. blendModTime and blendSize
// participate in the cache key; callers pass the source stat they already
// collected.
func (c *Converter) GLB(ctx context.Context, blendPath string, blendModTime time.Time, blendSize int64) (string, error) {
	if !c.Available() {
		return "", fmt.Errorf("%w: install Blender or configure MESHSTUDIO_BLENDER_IMAGE", ErrUnavailable)
	}

	key := cacheKey(blendPath, blendModTime, blendSize)
	out := filepath.Join(c.dir, key+".glb")
	if st, err := os.Stat(out); err == nil && st.Size() > 0 {
		return out, nil
	}

	// Serialize concurrent requests for one source; different sources convert
	// independently.
	unlock := c.enter(key)
	defer unlock()
	if st, err := os.Stat(out); err == nil && st.Size() > 0 {
		return out, nil
	}

	if err := os.MkdirAll(c.dir, 0o755); err != nil {
		return "", fmt.Errorf("create convert cache dir: %w", err)
	}
	tmp, err := os.CreateTemp(c.dir, key+"-*.glb")
	if err != nil {
		return "", fmt.Errorf("create temp glb: %w", err)
	}
	tmpName := tmp.Name()
	_ = tmp.Close()
	defer os.Remove(tmpName) // no-op once the rename consumed the file

	ctx, cancel := context.WithTimeout(ctx, c.timeout)
	defer cancel()

	var stderr []byte
	if c.image != "" {
		stderr, err = c.runDocker(ctx, blendPath, tmpName)
	} else {
		stderr, err = c.runLocal(ctx, blendPath, tmpName)
	}
	if ctx.Err() == context.DeadlineExceeded {
		return "", fmt.Errorf("%w: blender timed out after %s", ErrFailed, c.timeout)
	}
	if err != nil {
		return "", fmt.Errorf("%w: %v: %s", ErrFailed, err, tail(string(stderr), 400))
	}
	st, err := os.Stat(tmpName)
	if err != nil || st.Size() == 0 {
		return "", fmt.Errorf("%w: blender produced no output: %s", ErrFailed, tail(string(stderr), 400))
	}
	if err := os.Rename(tmpName, out); err != nil {
		return "", fmt.Errorf("publish cached glb: %w", err)
	}
	return out, nil
}

// runLocal executes a host Blender. --disable-autoexec keeps Python embedded
// in the .blend from running at startup; our export runs via --python-expr.
func (c *Converter) runLocal(ctx context.Context, blendPath, outPath string) ([]byte, error) {
	cmd := exec.CommandContext(ctx, c.bin,
		"-b", blendPath,
		"--disable-autoexec",
		"--python-expr", glbExportScript,
		"--", outPath,
	)
	return cmd.CombinedOutput()
}

// runDocker executes the pinned sandbox image with the guide's containment
// flags: no network, capped memory/CPU/pids, source mounted read-only.
func (c *Converter) runDocker(ctx context.Context, blendPath, outPath string) ([]byte, error) {
	srcDir := filepath.Dir(blendPath)
	args := []string{
		"run", "--rm",
		"--network=none", "--memory=2g", "--cpus=2", "--pids-limit=256",
		"-v", srcDir + ":/work:ro",
		"-v", c.dir + ":/out",
		c.image,
		"-b", "/work/" + filepath.Base(blendPath),
		"--disable-autoexec",
		"--python", "/opt/export_glb.py",
		"--", "/out/" + filepath.Base(outPath),
	}
	cmd := exec.CommandContext(ctx, "docker", args...)
	return cmd.CombinedOutput()
}

// enter takes the per-key conversion lock, creating it on first use.
func (c *Converter) enter(key string) func() {
	c.mu.Lock()
	lock, ok := c.locks[key]
	if !ok {
		lock = &sync.Mutex{}
		c.locks[key] = lock
	}
	c.mu.Unlock()
	lock.Lock()
	return lock.Unlock
}

func cacheKey(blendPath string, modTime time.Time, size int64) string {
	h := sha256.New()
	fmt.Fprintf(h, "%s\x00%d\x00%d", blendPath, modTime.UnixNano(), size)
	return hex.EncodeToString(h.Sum(nil))[:32]
}

func tail(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[len(s)-n:]
}
