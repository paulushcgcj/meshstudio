// Library-wide search over folder names. The folders screen filters only the
// currently listed level; this endpoint answers "where is X" across the whole
// tree in one request.

package library

import (
	"context"
	"fmt"
	"path"
	"slices"
	"strings"
)

// Budgets mirror the depth=all walk: a search must not turn into an
// unbounded crawl of the NAS. Matching is on directory names only (the
// survey's titles ARE the folder names), so no file reads happen until a
// match is summarised.
const (
	searchExpansionBudget = 600
	searchMaxDepth        = 8
	searchDefaultLimit    = 10
	searchMaxLimit        = 50
)

// SearchResult is one matched folder: a project (fully summarised) or a
// category (name/path only — expanding it is the caller's next request).
type SearchResult struct {
	Kind    string          `json:"kind"` // "project" | "category"
	Name    string          `json:"name"`
	Path    string          `json:"path"`
	Project *ProjectSummary `json:"project,omitempty"`
}

// SearchListing wraps matches plus the honest budget flag.
type SearchListing struct {
	Items     []SearchResult `json:"items"`
	Truncated bool           `json:"truncated"`
}

// Search walks the tree breadth-first (shallow matches rank higher) looking
// for term in directory names, case-insensitively. Exclusions and the
// hidden/symlink rules apply exactly as in listings.
func (r *Repo) Search(ctx context.Context, term string, limit int) (*SearchListing, error) {
	term = strings.TrimSpace(term)
	if len(term) < 2 {
		return nil, fmt.Errorf("search term needs at least 2 characters: %w", ErrInvalidQuery)
	}
	if limit <= 0 {
		limit = searchDefaultLimit
	}
	if limit > searchMaxLimit {
		return nil, fmt.Errorf("limit must be 1..%d: %w", searchMaxLimit, ErrInvalidQuery)
	}
	needle := strings.ToLower(term)

	rootAbs, err := r.resolve(ctx, "")
	if err != nil {
		return nil, err
	}

	type queueItem struct {
		rel  string
		abs  string
		kids []childDir // pre-read children, nil when the dir still needs reading
	}
	// Seed with the root's children so the root itself is never a match.
	rootKids, err := childrenOf(rootAbs, nil)
	if err != nil {
		return nil, err
	}
	rootKids = slices.DeleteFunc(rootKids, func(k childDir) bool { return r.exclude[k.name] })

	queue := []queueItem{{rel: "", abs: rootAbs, kids: rootKids}}
	budget := searchExpansionBudget
	out := &SearchListing{Items: []SearchResult{}}

	for len(queue) > 0 {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		cur := queue[0]
		queue = queue[1:]

		kids := cur.kids
		if kids == nil {
			// Only budgeted expansions keep pre-read children; deeper dirs
			// are read on pop, counted against the budget.
			if budget <= 0 {
				out.Truncated = true
				continue
			}
			budget--
			kids, err = childrenOf(cur.abs, nil)
			if err != nil {
				continue // unreadable directory: skip, keep the search alive
			}
		}

		depth := strings.Count(cur.rel, "/") + 1 // rel of the PARENT; kids sit one below
		for _, k := range kids {
			krel := path.Join(cur.rel, k.name)
			if strings.Contains(strings.ToLower(k.name), needle) {
				if len(out.Items) >= limit {
					out.Truncated = true
					continue
				}
				if k.isProject {
					summary, err := r.summarize(ctx, krel, k)
					if err != nil {
						return nil, err
					}
					out.Items = append(out.Items, SearchResult{
						Kind: "project", Name: k.name, Path: "/" + krel, Project: summary,
					})
				} else {
					out.Items = append(out.Items, SearchResult{
						Kind: "category", Name: k.name, Path: "/" + krel,
					})
				}
			}
			if !k.isProject && depth < searchMaxDepth {
				// Categories are expanded (kids stay nil: budget counted on pop).
				queue = append(queue, queueItem{rel: krel, abs: k.abs})
			}
		}
	}
	return out, nil
}
