package config

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestLoadDefaults(t *testing.T) {
	root := t.TempDir()
	t.Setenv("MESHSTUDIO_MODEL_ROOT", root)
	t.Setenv("MESHSTUDIO_ADDR", "")
	t.Setenv("MESHSTUDIO_EXCLUDE", "")
	t.Setenv("MESHSTUDIO_CORS_ORIGIN", "")

	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.ModelRoot != root {
		t.Errorf("ModelRoot = %q, want %q", cfg.ModelRoot, root)
	}
	if cfg.Addr != DefaultAddr {
		t.Errorf("Addr = %q, want %q", cfg.Addr, DefaultAddr)
	}
	want := []string{"mnemon", "9-Downloads", "to_ssd"}
	if strings.Join(cfg.Exclude, ",") != strings.Join(want, ",") {
		t.Errorf("Exclude = %v, want %v", cfg.Exclude, want)
	}
	if cfg.CORSOrigin != "" {
		t.Errorf("CORSOrigin = %q, want empty (off by default)", cfg.CORSOrigin)
	}
}

func TestDefaultModelRootConstant(t *testing.T) {
	if DefaultModelRoot != "/mnt/nas/STL" {
		t.Errorf("DefaultModelRoot = %q, want /mnt/nas/STL", DefaultModelRoot)
	}
}

func TestLoadOverrides(t *testing.T) {
	root := t.TempDir()
	t.Setenv("MESHSTUDIO_MODEL_ROOT", root)
	t.Setenv("MESHSTUDIO_ADDR", "127.0.0.1:9999")
	t.Setenv("MESHSTUDIO_EXCLUDE", " scratch , mnemon ,, ")
	t.Setenv("MESHSTUDIO_CORS_ORIGIN", "http://localhost:5173")

	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Addr != "127.0.0.1:9999" {
		t.Errorf("Addr = %q", cfg.Addr)
	}
	if strings.Join(cfg.Exclude, ",") != "scratch,mnemon" {
		t.Errorf("Exclude = %v, want [scratch mnemon]", cfg.Exclude)
	}
	if cfg.CORSOrigin != "http://localhost:5173" {
		t.Errorf("CORSOrigin = %q", cfg.CORSOrigin)
	}
}

func TestValidateFailures(t *testing.T) {
	root := t.TempDir()
	file := filepath.Join(t.TempDir(), "file")
	if err := os.WriteFile(file, []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	base := func() *Config {
		return &Config{Addr: ":8080", ModelRoot: root}
	}
	tests := []struct {
		name      string
		mutate    func(*Config)
		wantInMsg string
	}{
		{"bad address", func(c *Config) { c.Addr = "nonsense" }, "MESHSTUDIO_ADDR"},
		{"empty address", func(c *Config) { c.Addr = "" }, "MESHSTUDIO_ADDR"},
		{"missing root", func(c *Config) { c.ModelRoot = filepath.Join(t.TempDir(), "nope") }, "MESHSTUDIO_MODEL_ROOT"},
		{"root is a file", func(c *Config) { c.ModelRoot = file }, "not a directory"},
		{"bad cors origin", func(c *Config) { c.CORSOrigin = "localhost:5173" }, "MESHSTUDIO_CORS_ORIGIN"},
		{"cors origin with path", func(c *Config) { c.CORSOrigin = "http://localhost:5173/api" }, "MESHSTUDIO_CORS_ORIGIN"},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			cfg := base()
			tc.mutate(cfg)
			err := cfg.Validate()
			if err == nil {
				t.Fatal("Validate must fail")
			}
			if !strings.Contains(err.Error(), tc.wantInMsg) {
				t.Errorf("error %q must mention %q", err, tc.wantInMsg)
			}
		})
	}
}
