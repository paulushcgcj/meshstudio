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
		return &Config{Addr: ":8080", ModelRoot: root, ConvertTimeout: DefaultConvertTimeout}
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

func TestLoadBlendOverrides(t *testing.T) {
	root := t.TempDir()
	t.Setenv("MESHSTUDIO_MODEL_ROOT", root)
	t.Setenv("MESHSTUDIO_BLENDER_BIN", "/opt/blender/blender")
	t.Setenv("MESHSTUDIO_BLENDER_IMAGE", "blender-export:4.2")
	t.Setenv("MESHSTUDIO_CONVERT_DIR", "/var/cache/meshstudio")
	t.Setenv("MESHSTUDIO_CONVERT_TIMEOUT", "90s")

	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.BlenderBin != "/opt/blender/blender" {
		t.Errorf("BlenderBin = %q", cfg.BlenderBin)
	}
	if cfg.BlenderImage != "blender-export:4.2" {
		t.Errorf("BlenderImage = %q", cfg.BlenderImage)
	}
	if cfg.ConvertDir != "/var/cache/meshstudio" {
		t.Errorf("ConvertDir = %q", cfg.ConvertDir)
	}
	if cfg.ConvertTimeout.String() != "1m30s" {
		t.Errorf("ConvertTimeout = %v, want 90s", cfg.ConvertTimeout)
	}
}

func TestLoadBlendDefaults(t *testing.T) {
	t.Setenv("MESHSTUDIO_MODEL_ROOT", t.TempDir())
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.BlenderBin != "blender" {
		t.Errorf("BlenderBin = %q, want blender", cfg.BlenderBin)
	}
	if cfg.BlenderImage != "" {
		t.Errorf("BlenderImage = %q, want empty (local mode)", cfg.BlenderImage)
	}
	if cfg.ConvertTimeout != DefaultConvertTimeout {
		t.Errorf("ConvertTimeout = %v, want %v", cfg.ConvertTimeout, DefaultConvertTimeout)
	}
}

func TestLoadConvertTimeoutInvalid(t *testing.T) {
	t.Setenv("MESHSTUDIO_MODEL_ROOT", t.TempDir())
	t.Setenv("MESHSTUDIO_CONVERT_TIMEOUT", "soon")
	if _, err := Load(); err == nil || !strings.Contains(err.Error(), "MESHSTUDIO_CONVERT_TIMEOUT") {
		t.Errorf("err = %v, want MESHSTUDIO_CONVERT_TIMEOUT named failure", err)
	}
}
