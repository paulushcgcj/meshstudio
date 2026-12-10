// Command meshstudio-server serves the local STL model library over HTTP.
// This file is wiring only: configuration, startup validation, and graceful
// shutdown on SIGINT/SIGTERM.
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/paulushcgcj/meshstudio/backend/internal/config"
	"github.com/paulushcgcj/meshstudio/backend/internal/convert"
	"github.com/paulushcgcj/meshstudio/backend/internal/envfile"
	"github.com/paulushcgcj/meshstudio/backend/internal/httpapi"
	"github.com/paulushcgcj/meshstudio/backend/internal/library"
)

func main() {
	logger := slog.New(slog.NewTextHandler(os.Stderr, nil))
	if err := run(logger); err != nil {
		logger.Error("fatal", "error", err)
		os.Exit(1)
	}
}

func run(logger *slog.Logger) error {
	// dotenv first so config validation sees the full picture. Precedence:
	// --env-file flag > MESHSTUDIO_ENV_FILE > ./.env next to the working
	// directory (run from backend/). Real environment variables always win,
	// so CI and one-off overrides keep working.
	envPath := flag.String("env-file", "", "path to a dotenv file (default: MESHSTUDIO_ENV_FILE, then ./.env)")
	flag.Parse()
	path := *envPath
	if path == "" {
		path = os.Getenv("MESHSTUDIO_ENV_FILE")
	}
	if path == "" {
		path = ".env"
	}
	if applied, err := envfile.Load(path); err != nil {
		return fmt.Errorf("env file: %w", err)
	} else if applied > 0 {
		logger.Info("env file applied", "path", path, "vars", applied)
	}

	cfg, err := config.Load()
	if err != nil {
		return fmt.Errorf("configuration: %w", err)
	}
	repo, err := library.New(cfg.ModelRoot, cfg.Exclude)
	if err != nil {
		return fmt.Errorf("model library: %w", err)
	}
	blender := convert.New(convert.Options{
		Bin:     cfg.BlenderBin,
		Image:   cfg.BlenderImage,
		Dir:     cfg.ConvertDir,
		Timeout: cfg.ConvertTimeout,
	})
	scad := convert.NewScad(convert.Options{
		Bin:   cfg.OpenSCADBin,
		Image: cfg.OpenSCADImage,
		Dir:   cfg.ConvertDir,
		// Deliberately no Timeout: OpenSCAD CSG renders default to their own,
		// longer bound; MESHSTUDIO_CONVERT_TIMEOUT overrides explicitly.
	})
	if raw := strings.TrimSpace(os.Getenv("MESHSTUDIO_CONVERT_TIMEOUT")); raw != "" {
		scad = convert.NewScad(convert.Options{
			Bin: cfg.OpenSCADBin, Image: cfg.OpenSCADImage, Dir: cfg.ConvertDir, Timeout: cfg.ConvertTimeout,
		})
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	srv := &http.Server{
		Addr:              cfg.Addr,
		Handler:           httpapi.NewRouter(repo, blender, scad, cfg.CORSOrigin, logger),
		ReadHeaderTimeout: 10 * time.Second,
	}

	// Buffered so the goroutine never blocks if run returns via the signal
	// path first; Shutdown gives it its exit.
	errCh := make(chan error, 1)
	go func() {
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- fmt.Errorf("listen: %w", err)
		}
	}()

	logger.Info("meshstudio listening",
		"addr", cfg.Addr,
		"modelRoot", repo.Root(),
		"exclude", cfg.Exclude,
		"corsOrigin", cfg.CORSOrigin,
	)

	select {
	case err := <-errCh:
		return err
	case <-ctx.Done():
		logger.Info("shutting down")
		shutCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 10*time.Second)
		defer cancel()
		if err := srv.Shutdown(shutCtx); err != nil {
			return fmt.Errorf("shutdown: %w", err)
		}
		return nil
	}
}
