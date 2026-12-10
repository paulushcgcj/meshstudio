package envfile

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func writeEnv(t *testing.T, content string) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), ".env")
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
	return path
}

func TestLoadAppliesMissingVarsOnly(t *testing.T) {
	t.Setenv("KEEP", "from-shell")
	path := writeEnv(t, `# comment line

KEEP=from-file
ADDED=hello
QUOTED="with spaces # and hash"
SINGLE='raw value'
export EXPORTED=yes
TRAILING=  spaced  
`)

	applied, err := Load(path)
	if err != nil {
		t.Fatal(err)
	}
	if applied != 5 {
		t.Errorf("applied = %d, want 5 (KEEP must not count)", applied)
	}
	if got := os.Getenv("KEEP"); got != "from-shell" {
		t.Errorf("KEEP = %q, real env must win", got)
	}
	for key, want := range map[string]string{
		"ADDED":    "hello",
		"QUOTED":   "with spaces # and hash",
		"SINGLE":   "raw value",
		"EXPORTED": "yes",
		"TRAILING": "spaced",
	} {
		if got := os.Getenv(key); got != want {
			t.Errorf("%s = %q, want %q", key, got, want)
		}
	}
}

func TestLoadMissingFileIsNoOp(t *testing.T) {
	applied, err := Load(filepath.Join(t.TempDir(), "absent.env"))
	if err != nil || applied != 0 {
		t.Errorf("applied, err = %d, %v, want 0, nil", applied, err)
	}
}

func TestLoadRejectsMalformedLine(t *testing.T) {
	path := writeEnv(t, "GOOD=1\nthis is not valid\n")

	_, err := Load(path)
	if err == nil {
		t.Fatal("malformed line accepted")
	}
	if !strings.Contains(err.Error(), ":2:") {
		t.Errorf("err = %q, want the line number in the message", err.Error())
	}
}

func TestLoadRejectsEmptyKey(t *testing.T) {
	path := writeEnv(t, "=novalue\n")
	if _, err := Load(path); err == nil {
		t.Fatal("empty key accepted")
	}
}
