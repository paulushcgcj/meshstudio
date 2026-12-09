package library

import (
	"strings"
	"testing"

	"github.com/paulushcgcj/meshstudio/backend/internal/testtree"
)

func TestParseFrontmatter(t *testing.T) {
	fm, body := ParseFrontmatter([]byte(testtree.InfoMD))
	if fm["design_id"] != "2440822" {
		t.Errorf("design_id = %q", fm["design_id"])
	}
	if fm["source_title"] != "A6 Notepad for Ultimate DND Players Kit" {
		t.Errorf("source_title = %q, want quotes stripped", fm["source_title"])
	}
	if fm["source_platform"] != "makerworld" {
		t.Errorf("source_platform = %q", fm["source_platform"])
	}
	if got := fm.List("tags"); len(got) != 2 || got[0] != "notebook" || got[1] != "dnd" {
		t.Errorf("tags = %v", got)
	}
	if got := fm.List("domain"); len(got) != 1 || got[0] != "3d-printing" {
		t.Errorf("domain = %v", got)
	}
	if !strings.HasPrefix(body, "# A6 Notepad") {
		t.Errorf("body = %q", body)
	}
}

func TestParseFrontmatterAbsent(t *testing.T) {
	text := "# Just markdown\n\nNo fence here.\n"
	fm, body := ParseFrontmatter([]byte(text))
	if len(fm) != 0 {
		t.Errorf("fm = %v, want empty", fm)
	}
	if body != text {
		t.Errorf("body = %q, want the whole text", body)
	}
}

func TestParseFrontmatterUnclosed(t *testing.T) {
	text := "---\nkey: value\nnever closed\n"
	fm, body := ParseFrontmatter([]byte(text))
	if len(fm) != 0 {
		t.Errorf("unclosed fence fm = %v, want empty", fm)
	}
	if body != text {
		t.Errorf("body = %q", body)
	}
}

func TestFrontmatterListScalar(t *testing.T) {
	fm := Frontmatter{"tags": "solo", "empty": ""}
	if got := fm.List("tags"); len(got) != 1 || got[0] != "solo" {
		t.Errorf("scalar list = %v", got)
	}
	if got := fm.List("empty"); got != nil {
		t.Errorf("empty list = %v, want nil", got)
	}
}
