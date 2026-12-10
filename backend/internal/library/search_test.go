package library

import (
	"context"
	"errors"
	"testing"

	"github.com/paulushcgcj/meshstudio/backend/internal/testtree"
)

func TestSearchFindsAcrossLevels(t *testing.T) {
	repo, _ := newStandardRepo(t)
	ctx := context.Background()

	// Deep project: category > subcategory > project, found from the root.
	res, err := repo.Search(ctx, "kamehameha", 0)
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Items) != 1 || res.Items[0].Kind != "project" {
		t.Fatalf("items = %+v, want one project", res.Items)
	}
	if got, want := res.Items[0].Path, "/"+testtree.GokuRel; got != want {
		t.Errorf("path = %q, want %q", got, want)
	}
	if res.Items[0].Project == nil || res.Items[0].Project.Title == "" {
		t.Errorf("project summary missing: %+v", res.Items[0])
	}

	// Case-insensitive partial term matching both a category and a project title.
	res, err = repo.Search(ctx, "cricut", 0)
	if err != nil {
		t.Fatal(err)
	}
	var kinds = map[string]int{}
	for _, it := range res.Items {
		kinds[it.Kind]++
	}
	if kinds["category"] < 1 || kinds["project"] < 1 {
		t.Errorf("items = %+v, want both a category and a project hit", res.Items)
	}

	// No match: empty, honest, not truncated.
	res, err = repo.Search(ctx, "zzz-nothing", 0)
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Items) != 0 || res.Truncated {
		t.Errorf("items = %+v truncated = %v, want empty and complete", res.Items, res.Truncated)
	}
}

func TestSearchValidatesInput(t *testing.T) {
	repo, _ := newStandardRepo(t)
	ctx := context.Background()

	if _, err := repo.Search(ctx, "a", 0); !errors.Is(err, ErrInvalidQuery) {
		t.Errorf("short term err = %v, want ErrInvalidQuery", err)
	}
	if _, err := repo.Search(ctx, "goku", searchMaxLimit+1); !errors.Is(err, ErrInvalidQuery) {
		t.Errorf("oversized limit err = %v, want ErrInvalidQuery", err)
	}
}

func TestSearchHonorsExclusions(t *testing.T) {
	repo, _ := newStandardRepo(t)
	// mnemon is excluded and holds should-not-surface.stl's directory. Its
	// name would match a naive walk; it must not match here.
	res, err := repo.Search(context.Background(), "mnemon", 0)
	if err != nil {
		t.Fatal(err)
	}
	for _, it := range res.Items {
		t.Errorf("excluded directory surfaced: %+v", it)
	}
}
