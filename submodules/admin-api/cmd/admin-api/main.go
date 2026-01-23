// Package main is the entry point for the Admin API service.
// Purpose: Admin API for Coralie SFU system monitoring and control.
// Key responsibilities:
//   - Initialize application
//   - Set up signal handling (SIGINT/SIGTERM)
//   - Start HTTP server
//   - Graceful shutdown
// Imports: stdlib (context, os, os/signal, syscall, log)
// If you are an AI agent: Keep main.go thin (wiring only). All logic should be in internal/ packages.
//   Ensure graceful shutdown with bounded timeout. All goroutines must exit on ctx.Done().

package main

import (
	"context"
	"flag"
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/coralie-sfu/coralie-sfu-admin-api/internal/app"
	"github.com/coralie-sfu/coralie-sfu-admin-api/internal/run"
)

var (
	shutdownTimeout = flag.Duration("shutdown-timeout", 5*time.Second, "Shutdown timeout")
)

func main() {
	flag.Parse()

	cfg := app.LoadConfig("admin-api")

	// Write PID file if enabled
	if cfg.WritePID {
		if err := run.MaybeWritePID("admin-api"); err != nil {
			log.Printf("Failed to write PID file: %v", err)
		}
		defer run.RemovePID("admin-api")
	}

	// Create root context cancelled by signals
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, os.Interrupt, syscall.SIGTERM)

	go func() {
		sig := <-sigCh
		log.Printf("Received signal: %v", sig)
		cancel()
	}()

	// Create and run app
	application := app.NewApp(cfg, ctx)

	// Start HTTP server
	errCh := make(chan error, 1)
	go func() {
		if err := application.RunHTTP(ctx); err != nil {
			errCh <- err
		}
	}()

	// Wait for context cancellation or error
	select {
	case <-ctx.Done():
		log.Println("Shutting down...")
		shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), *shutdownTimeout)
		defer shutdownCancel()
		if err := application.Shutdown(shutdownCtx); err != nil {
			log.Printf("Shutdown error: %v", err)
		}
	case err := <-errCh:
		log.Fatalf("Fatal error: %v", err)
	}

	log.Println("Exiting")
}
