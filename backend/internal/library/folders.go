package library

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"regexp"
	"slices"
	"strings"
)

// Payload shapes mirror frontend/src/data/types.ts; JSON names follow the
// backend API contract. Extra fields beyond the TS types are additive.

// ProjectSummary is one project folder as listed in the directory tree.
type ProjectSummary struct {
	DesignID  string   `json:"designId"`
	Title     string   `json:"title"`
	Path      string   `json:"path"`
	Platform  string   `json:"platform"`
	Status    string   `json:"status"`
	Author    string   `json:"author"`
	Updated   string   `json:"updated"`
	FileCount int      `json:"fileCount"`
	STLCount  int      `json:"stlCount"`
	SizeMB    float64  `json:"sizeMB"`
	SizeBytes int64    `json:"sizeBytes"`
	Tags      []string `json:"tags"`
	HasInfoMd bool     `json:"hasInfoMd"`
	Featured  bool     `json:"featured"`
}

// Children is the nested pair every folder node carries; arrays may be empty
// but are never null.
type Children struct {
	Categories []CategoryNode   `json:"categories"`
	Projects   []ProjectSummary `json:"projects"`
}

// CategoryNode is a subfolder. Counts are contents-derived from its immediate
// children, not from the length of Children (which is populated only in
// depth=all mode).
type CategoryNode struct {
	ID               string   `json:"id"`
	Name             string   `json:"name"`
	Path             string   `json:"path"`
	SubcategoryCount int      `json:"subcategoryCount"`
	ProjectCount     int      `json:"projectCount"`
	Children         Children `json:"children"`
}

// FolderNode is one lazily listed directory. Path is the breadcrumb trail of
// folder names (string array per the TS type), root being empty.
type FolderNode struct {
	ID         string           `json:"id"`
	Name       string           `json:"name"`
	Path       []string         `json:"path"`
	Categories []CategoryNode   `json:"categories"`
	Projects   []ProjectSummary `json:"projects"`
}

// Budgets for depth=all: the survey caps full walks (1,004 directories is not
// a cheap response), so the recursive mode stops expanding categories after
// either limit and leaves deeper children empty.
const (
	allModeNodeBudget = 400
	allModeMaxDepth   = 6
)

// childDir is a visible subdirectory with its own pre-read entries, so a
// directory is never read twice within one listing.
type childDir struct {
	name      string
	abs       string
	entries   []os.DirEntry
	isProject bool
}

// childrenOf classifies every visible subdirectory of abs by contents.
// preloaded may carry abs's own entries when the caller already read them.
func childrenOf(abs string, preloaded []os.DirEntry) ([]childDir, error) {
	entries := preloaded
	if entries == nil {
		var err error
		entries, err = visibleEntries(abs)
		if err != nil {
			return nil, err
		}
	}
	var out []childDir
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		childAbs := abs + string(os.PathSeparator) + e.Name()
		sub, err := visibleEntries(childAbs)
		if err != nil {
			// An unreadable subdirectory must not fail the whole listing.
			continue
		}
		out = append(out, childDir{name: e.Name(), abs: childAbs, entries: sub, isProject: isProject(sub)})
	}
	return out, nil
}

// Folder lists one directory level (depth=1) or, with all set, a budget- and
// depth-capped subtree. Loose files inside categories are not listed: they
// are bookmarks and downloader artefacts, not projects.
func (r *Repo) Folder(ctx context.Context, rel string, all bool) (*FolderNode, error) {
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
	cleaned := cleanRel(rel)
	node := &FolderNode{
		ID:         "/" + cleaned,
		Name:       r.rootName,
		Path:       []string{},
		Categories: []CategoryNode{},
		Projects:   []ProjectSummary{},
	}
	if cleaned != "" {
		node.Name = path.Base(cleaned)
		node.Path = strings.Split(cleaned, "/")
	}
	kids, err := childrenOf(abs, nil)
	if err != nil {
		return nil, err
	}
	if cleaned == "" {
		// Exclusions are a top-level rule; resolve() already blocks direct
		// requests, this keeps them out of the root listing too.
		kids = slices.DeleteFunc(kids, func(k childDir) bool { return r.exclude[k.name] })
	}
	budget := allModeNodeBudget
	cats, projects, err := r.expand(ctx, cleaned, kids, all, 1, &budget)
	if err != nil {
		return nil, err
	}
	node.Categories = cats
	node.Projects = projects
	return node, nil
}

// expand turns classified children into the payload pair, recursing into
// categories only while the depth=all budget lasts.
func (r *Repo) expand(ctx context.Context, rel string, kids []childDir, all bool, depth int, budget *int) ([]CategoryNode, []ProjectSummary, error) {
	cats := []CategoryNode{}
	projects := []ProjectSummary{}
	for _, k := range kids {
		if err := ctx.Err(); err != nil {
			return nil, nil, err
		}
		krel := path.Join(rel, k.name)
		if k.isProject {
			summary, err := r.summarize(ctx, krel, k)
			if err != nil {
				return nil, nil, err
			}
			projects = append(projects, *summary)
			continue
		}
		cn := CategoryNode{
			ID:   "/" + krel,
			Name: k.name,
			Path: "/" + krel,
			Children: Children{
				Categories: []CategoryNode{},
				Projects:   []ProjectSummary{},
			},
		}
		subKids, err := childrenOf(k.abs, k.entries)
		if err != nil {
			return nil, nil, err
		}
		for _, sk := range subKids {
			if sk.isProject {
				cn.ProjectCount++
			} else {
				cn.SubcategoryCount++
			}
		}
		if all && depth < allModeMaxDepth && *budget > 0 {
			*budget--
			subCats, subProjects, err := r.expand(ctx, krel, subKids, all, depth+1, budget)
			if err != nil {
				return nil, nil, err
			}
			cn.Children.Categories = subCats
			cn.Children.Projects = subProjects
		}
		cats = append(cats, cn)
	}
	return cats, projects, nil
}

// Project returns the summary for one project directory.
func (r *Repo) Project(ctx context.Context, rel string) (*ProjectSummary, error) {
	k, err := r.projectDir(ctx, rel)
	if err != nil {
		return nil, err
	}
	return r.summarize(ctx, cleanRel(rel), k)
}

// projectDir resolves rel and requires its contents to make it a project.
func (r *Repo) projectDir(ctx context.Context, rel string) (childDir, error) {
	abs, err := r.resolve(ctx, rel)
	if err != nil {
		return childDir{}, err
	}
	st, err := os.Stat(abs)
	if err != nil {
		return childDir{}, translateMissing(err, rel)
	}
	if !st.IsDir() {
		return childDir{}, fmt.Errorf("%s: %w", rel, fs.ErrNotExist)
	}
	entries, err := visibleEntries(abs)
	if err != nil {
		return childDir{}, err
	}
	if !isProject(entries) {
		return childDir{}, fmt.Errorf("%s: %w", rel, ErrNotProject)
	}
	return childDir{name: path.Base(cleanRel(rel)), abs: abs, entries: entries, isProject: true}, nil
}

var designIDSuffix = regexp.MustCompile(` - (\d+)$`)

// resolveDesignID follows the survey's order: info.md design_id, then a
// trailing " - <digits>" folder-name suffix, then the folder name itself —
// folder names are handles, not ids, and are not unique.
func resolveDesignID(folderName string, fm Frontmatter) string {
	if id := strings.TrimSpace(fm["design_id"]); id != "" {
		return id
	}
	if m := designIDSuffix.FindStringSubmatch(folderName); m != nil {
		return m[1]
	}
	return folderName
}

func normalizePlatform(v string) string {
	switch strings.ToLower(strings.TrimSpace(v)) {
	case "makerworld":
		return "makerworld"
	case "printables":
		return "printables"
	default:
		return "local-cad"
	}
}

func normalizeStatus(v string) string {
	switch strings.ToLower(strings.TrimSpace(v)) {
	case "printed":
		return "printed"
	case "archived":
		return "archived"
	default:
		return "inbox"
	}
}

// summarize builds the payload summary. Metadata is the uncommon case (52 of
// ~102 projects), so every field has a directory-derived fallback; updated
// falls back to the folder mtime as a real YYYY-MM-DD date, never an invented
// time component.
func (r *Repo) summarize(ctx context.Context, rel string, k childDir) (*ProjectSummary, error) {
	name := path.Base(rel)
	s := &ProjectSummary{
		DesignID: name,
		Title:    name,
		Path:     "/" + rel,
		Platform: "local-cad",
		Status:   "inbox",
		Tags:     []string{},
	}
	if st, err := os.Stat(k.abs); err == nil {
		s.Updated = st.ModTime().Format("2006-01-02")
	}
	if infoName, ok := findEntry(k.entries, "info.md"); ok {
		s.HasInfoMd = true
		s.Featured = true
		data, err := os.ReadFile(k.abs + string(os.PathSeparator) + infoName)
		if err == nil {
			fm, _ := ParseFrontmatter(data)
			s.DesignID = resolveDesignID(name, fm)
			if t := strings.TrimSpace(fm["source_title"]); t != "" {
				s.Title = t
			}
			s.Platform = normalizePlatform(fm["source_platform"])
			s.Status = normalizeStatus(fm["status"])
			if a := strings.TrimSpace(fm["source_author"]); a != "" {
				s.Author = a
			}
			if u := strings.TrimSpace(fm["updated"]); u != "" {
				s.Updated = strings.Trim(u, `"'`)
			}
			if tags := fm.List("tags"); tags != nil {
				s.Tags = tags
			}
		}
	} else {
		s.DesignID = resolveDesignID(name, nil)
	}
	files, err := r.collectFiles(ctx, k.abs, "", k.entries)
	if err != nil {
		return nil, err
	}
	for _, f := range files {
		s.FileCount++
		s.SizeBytes += f.Size
		if f.Format == "stl" {
			s.STLCount++
		}
	}
	s.SizeMB = round1MB(s.SizeBytes)
	return s, nil
}

// TopLevelCount reports the visible top-level directories for the health
// payload; counting projects instead would require the forbidden full walk.
func (r *Repo) TopLevelCount(ctx context.Context) (int, error) {
	if err := ctx.Err(); err != nil {
		return 0, err
	}
	entries, err := visibleEntries(r.root)
	if err != nil {
		if errors.Is(err, fs.ErrNotExist) {
			return 0, ErrRootGone
		}
		return 0, err
	}
	count := 0
	for _, e := range entries {
		if e.IsDir() && !r.exclude[e.Name()] {
			count++
		}
	}
	return count, nil
}

// ProjectMeta carries the breadcrumb fields the viewer header needs. The
// source YAML's domain list flattens to its first element, exactly as the
// Stitch screens do client-side. Projects without info.md get directory-
// derived fallbacks rather than a 404: "no metadata" is the common case.
type ProjectMeta struct {
	DesignID   string `json:"designId"`
	Title      string `json:"title"`
	Domain     string `json:"domain"`
	Platform   string `json:"platform"`
	Author     string `json:"author"`
	Updated    string `json:"updated"`
	Status     string `json:"status"`
	InstanceID string `json:"instanceId,omitempty"`
	SourceURL  string `json:"sourceUrl,omitempty"`
}

// Meta derives the breadcrumb metadata for one project.
func (r *Repo) Meta(ctx context.Context, rel string) (*ProjectMeta, error) {
	k, err := r.projectDir(ctx, rel)
	if err != nil {
		return nil, err
	}
	name := k.name
	m := &ProjectMeta{
		DesignID: resolveDesignID(name, nil),
		Title:    name,
		Platform: "local-cad",
		Status:   "inbox",
	}
	if st, err := os.Stat(k.abs); err == nil {
		m.Updated = st.ModTime().Format("2006-01-02")
	}
	if infoName, ok := findEntry(k.entries, "info.md"); ok {
		data, err := os.ReadFile(k.abs + string(os.PathSeparator) + infoName)
		if err == nil {
			fm, _ := ParseFrontmatter(data)
			m.DesignID = resolveDesignID(name, fm)
			if t := strings.TrimSpace(fm["source_title"]); t != "" {
				m.Title = t
			}
			if d := fm.List("domain"); len(d) > 0 {
				m.Domain = d[0]
			}
			m.Platform = normalizePlatform(fm["source_platform"])
			m.Status = normalizeStatus(fm["status"])
			m.Author = strings.TrimSpace(fm["source_author"])
			if u := strings.TrimSpace(fm["updated"]); u != "" {
				m.Updated = strings.Trim(u, `"'`)
			}
			m.InstanceID = strings.TrimSpace(fm["instance_id"])
			m.SourceURL = strings.TrimSpace(fm["source_url"])
		}
	}
	return m, nil
}

func translateMissing(err error, rel string) error {
	if errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("%s: %w", rel, fs.ErrNotExist)
	}
	return err
}
