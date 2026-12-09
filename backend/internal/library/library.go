// Package library is the filesystem repository over the model library root.
//
// The real library (8,964 files, 169 GB, 1,004 directories) forbids whole-tree
// walks per request: every entry point reads at most one directory level (or one
// file) lazily. The tree is treated as untrusted input — the root contains a
// .env with a live token plus downloader tooling — so all path resolution goes
// through [Repo.resolve] and hidden entries are never listed or served.
package library

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"syscall"
)

// Sentinel errors mapped to problem+json codes by the HTTP layer.
var (
	// ErrInvalidPath reports a traversal attempt, an escaping symlink, or any
	// path component beginning with "." — rejected outright, never normalised.
	ErrInvalidPath = errors.New("path is outside the library or contains a hidden component")
	// ErrNotProject reports a directory whose contents do not make it a project.
	ErrNotProject = errors.New("directory is not a project")
	// ErrNoInfo reports a missing info.md/page.md document.
	ErrNoInfo = errors.New("document not found")
	// ErrNoAssembly reports a project without an assembly.json declaration.
	ErrNoAssembly = errors.New("project declares no assembly")
	// ErrNotFile reports a path that resolves to something other than a regular file.
	ErrNotFile = errors.New("not a regular file")
	// ErrRootGone reports the library root disappearing at runtime (NAS unmounted).
	ErrRootGone = errors.New("library root is no longer available")
	// ErrInvalidQuery reports a malformed or out-of-enum query parameter value.
	ErrInvalidQuery = errors.New("invalid query parameter")
)

// Repo serves one library root. It is safe for concurrent use.
type Repo struct {
	root     string // absolute, symlinks resolved, no trailing separator
	rootName string
	exclude  map[string]bool
}

// New validates the root (exists, directory, readable) and pins its resolved
// form so later symlink checks compare against the real mount location.
func New(root string, exclude []string) (*Repo, error) {
	abs, err := filepath.Abs(root)
	if err != nil {
		return nil, fmt.Errorf("resolving model root: %w", err)
	}
	resolved, err := filepath.EvalSymlinks(abs)
	if err != nil {
		return nil, fmt.Errorf("model root %q is not accessible: %w", root, err)
	}
	st, err := os.Stat(resolved)
	if err != nil {
		return nil, fmt.Errorf("model root %q is not accessible: %w", root, err)
	}
	if !st.IsDir() {
		return nil, fmt.Errorf("model root %q is not a directory", root)
	}
	f, err := os.Open(resolved)
	if err != nil {
		return nil, fmt.Errorf("model root %q is not readable: %w", root, err)
	}
	defer f.Close()
	// io.EOF here just means the root is empty, which is readable.
	if _, err := f.Readdirnames(1); err != nil && !errors.Is(err, io.EOF) {
		return nil, fmt.Errorf("model root %q is not readable: %w", root, err)
	}
	set := make(map[string]bool, len(exclude))
	for _, e := range exclude {
		set[e] = true
	}
	return &Repo{root: resolved, rootName: filepath.Base(resolved), exclude: set}, nil
}

// Root returns the resolved absolute library root (used by the health payload).
func (r *Repo) Root() string { return r.root }

// resolve maps a client-supplied root-relative path to an absolute filesystem
// path. The client path is untrusted, so in order:
//
//   - leading "/" is stripped (payload paths carry it) and every component is
//     rejected if empty or beginning with "." — this kills "..", ".", ".env"
//     and ".DS_Store" at every entry point without normalising them away;
//   - the configured top-level exclusions (scratch dirs) resolve to not-found;
//   - containment is checked lexically, then symlinks are resolved and
//     containment is checked again on separator boundaries, so neither a
//     planted link nor a sibling prefix (/root vs /root-evil) can escape.
func (r *Repo) resolve(ctx context.Context, rel string) (string, error) {
	if err := ctx.Err(); err != nil {
		return "", err
	}
	rel = strings.Trim(rel, "/")
	if rel == "" {
		return r.root, nil
	}
	parts := strings.Split(rel, "/")
	for i, p := range parts {
		if p == "" || strings.HasPrefix(p, ".") {
			return "", fmt.Errorf("%w (%q)", ErrInvalidPath, rel)
		}
		if i == 0 && r.exclude[p] {
			return "", fmt.Errorf("%s: %w", rel, fs.ErrNotExist)
		}
	}
	joined := filepath.Join(r.root, filepath.FromSlash(rel))
	if !within(r.root, joined) {
		return "", fmt.Errorf("%w (%q)", ErrInvalidPath, rel)
	}
	resolved, err := filepath.EvalSymlinks(joined)
	if err != nil {
		if errors.Is(err, fs.ErrNotExist) || errors.Is(err, syscall.ENOTDIR) {
			if _, rootErr := os.Stat(r.root); rootErr != nil {
				return "", fmt.Errorf("%w: %v", ErrRootGone, rootErr)
			}
			return "", fmt.Errorf("%s: %w", rel, fs.ErrNotExist)
		}
		return "", fmt.Errorf("resolving %q: %w", rel, err)
	}
	if !within(r.root, resolved) {
		return "", fmt.Errorf("%w: symlink target for %q leaves the library", ErrInvalidPath, rel)
	}
	return resolved, nil
}

// within reports whether p is root itself or strictly inside it, comparing on
// separator boundaries so "/mnt/nas/STLevil" does not pass for "/mnt/nas/STL".
func within(root, p string) bool {
	return p == root || strings.HasPrefix(p, root+string(filepath.Separator))
}

// visibleEntries lists a directory without hidden entries (dotfiles and
// __pycache__), the listing rule that keeps .env and .DS_Store unservable.
func visibleEntries(abs string) ([]os.DirEntry, error) {
	entries, err := os.ReadDir(abs)
	if err != nil {
		return nil, err
	}
	out := make([]os.DirEntry, 0, len(entries))
	for _, e := range entries {
		if !isHidden(e.Name()) {
			out = append(out, e)
		}
	}
	return out, nil
}

// findEntry resolves a filename case-insensitively; the library survey found
// info.md via `find -iname`, so casing is not guaranteed.
func findEntry(entries []os.DirEntry, name string) (string, bool) {
	for _, e := range entries {
		if strings.EqualFold(e.Name(), name) {
			return e.Name(), true
		}
	}
	return "", false
}

// cleanRel normalises a client path to a root-relative slash path with no
// leading or trailing slash, for building payload paths.
func cleanRel(rel string) string {
	return strings.Trim(rel, "/")
}
