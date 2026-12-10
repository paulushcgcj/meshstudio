// Package config is the single place that reads the process environment.
// Every setting is validated at startup so the server fails fast with a
// message naming the offending variable instead of serving a broken library.
package config

import (
	"errors"
	"fmt"
	"io"
	"net"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

const (
	// DefaultModelRoot is the NAS mount the library was surveyed on.
	DefaultModelRoot = "/mnt/nas/STL"
	DefaultAddr      = ":8080"
	// DefaultExclude lists the scratch directories at the library root that
	// are downloader working areas, not model categories.
	DefaultExclude = "mnemon,9-Downloads,to_ssd"
	// DefaultConvertTimeout bounds one headless Blender run for .blend files.
	DefaultConvertTimeout = 120 * time.Second
)

// Config holds every runtime setting for the server.
type Config struct {
	Addr       string
	ModelRoot  string
	Exclude    []string
	CORSOrigin string

	// Blender/.blend -> GLB conversion (internal/convert). BlenderImage
	// switches conversion to the sandboxed docker runner; empty means exec
	// BlenderBin locally. ConvertDir empty means the OS user cache dir.
	BlenderBin     string
	BlenderImage   string
	OpenSCADBin    string
	OpenSCADImage  string
	ConvertDir     string
	ConvertTimeout time.Duration
}

// Load reads configuration from the environment and validates it.
func Load() (*Config, error) {
	cfg := &Config{
		Addr:       envOr("MESHSTUDIO_ADDR", DefaultAddr),
		ModelRoot:  envOr("MESHSTUDIO_MODEL_ROOT", DefaultModelRoot),
		CORSOrigin: strings.TrimSpace(os.Getenv("MESHSTUDIO_CORS_ORIGIN")),
		Exclude:    splitList(envOr("MESHSTUDIO_EXCLUDE", DefaultExclude)),

		BlenderBin:     envOr("MESHSTUDIO_BLENDER_BIN", "blender"),
		BlenderImage:   strings.TrimSpace(os.Getenv("MESHSTUDIO_BLENDER_IMAGE")),
		OpenSCADBin:    envOr("MESHSTUDIO_OPENSCAD_BIN", "openscad"),
		OpenSCADImage:  strings.TrimSpace(os.Getenv("MESHSTUDIO_OPENSCAD_IMAGE")),
		ConvertDir:     strings.TrimSpace(os.Getenv("MESHSTUDIO_CONVERT_DIR")),
		ConvertTimeout: envDurationOr("MESHSTUDIO_CONVERT_TIMEOUT", DefaultConvertTimeout),
	}
	if err := cfg.Validate(); err != nil {
		return nil, err
	}
	return cfg, nil
}

// Validate checks the listen address, the CORS origin, and that the model
// root exists, is a directory, and can actually be listed.
func (c *Config) Validate() error {
	if c.ConvertTimeout <= 0 {
		return fmt.Errorf("MESHSTUDIO_CONVERT_TIMEOUT %q is not a positive duration", c.ConvertTimeout)
	}
	if _, _, err := net.SplitHostPort(c.Addr); err != nil {
		return fmt.Errorf("MESHSTUDIO_ADDR %q is not a valid listen address (want host:port or :port): %w", c.Addr, err)
	}
	if c.CORSOrigin != "" {
		u, err := url.Parse(c.CORSOrigin)
		if err != nil || u.Scheme == "" || u.Host == "" || u.Path != "" {
			return fmt.Errorf("MESHSTUDIO_CORS_ORIGIN %q must be a bare origin such as http://localhost:5173", c.CORSOrigin)
		}
	}
	st, err := os.Stat(c.ModelRoot)
	if err != nil {
		return fmt.Errorf("MESHSTUDIO_MODEL_ROOT %q is not accessible: %w", c.ModelRoot, err)
	}
	if !st.IsDir() {
		return fmt.Errorf("MESHSTUDIO_MODEL_ROOT %q is not a directory", c.ModelRoot)
	}
	f, err := os.Open(c.ModelRoot)
	if err != nil {
		return fmt.Errorf("MESHSTUDIO_MODEL_ROOT %q is not readable: %w", c.ModelRoot, err)
	}
	defer f.Close()
	// Readdirnames(1) reports io.EOF for an empty directory, which is still
	// readable — only a real error fails validation.
	if _, err := f.Readdirnames(1); err != nil && !errors.Is(err, io.EOF) {
		return fmt.Errorf("MESHSTUDIO_MODEL_ROOT %q is not readable: %w", c.ModelRoot, err)
	}
	return nil
}

func envOr(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

// envDurationOr parses the variable as a Go duration; on parse failure the
// zero value is returned so Validate rejects it with a named error.
func envDurationOr(key string, fallback time.Duration) time.Duration {
	v := strings.TrimSpace(os.Getenv(key))
	if v == "" {
		return fallback
	}
	if d, err := time.ParseDuration(v); err == nil {
		return d
	}
	if secs, err := strconv.Atoi(v); err == nil {
		return time.Duration(secs) * time.Second
	}
	return 0
}

func splitList(raw string) []string {
	var out []string
	for _, item := range strings.Split(raw, ",") {
		if item = strings.TrimSpace(item); item != "" {
			out = append(out, item)
		}
	}
	return out
}
