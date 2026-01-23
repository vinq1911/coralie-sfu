// Package app provides application lifecycle management.
// Purpose: Encapsulates service lifecycle (HTTP server, graceful shutdown).
// If you are an AI agent: Keep shutdown logic bounded. Ensure all goroutines exit on ctx.Done().

package app

import (
	"context"
	"log"
	"net/http"
	"time"

	httphandler "github.com/coralie-sfu/coralie-sfu-admin-api/internal/http"
	"github.com/coralie-sfu/coralie-sfu-admin-api/internal/mocktraffic"
)

// App encapsulates the application lifecycle.
type App struct {
	config         *Config
	httpServer     *http.Server
	mockGenerator  *mocktraffic.Generator
}

// NewApp creates a new App instance.
func NewApp(cfg *Config, ctx context.Context) *App {
	handler := httphandler.NewHandler(cfg.ServiceName, cfg.MockTraffic)
	
	// Create mock traffic generator if enabled
	var mockGen *mocktraffic.Generator
	if cfg.MockTraffic {
		mockGen = mocktraffic.NewGenerator(ctx, true)
		handler.SetMockGenerator(mockGen)
		
		// Inject test edges for development
		testEdges := []*mocktraffic.RelationshipEdge{
			{
				EdgeID:     "polycore-1->edgerelay-1:program_sub",
				FromNodeID: "polycore-1",
				ToNodeID:   "edgerelay-1",
				Kind:       "program_sub",
			},
			{
				EdgeID:     "edgerelay-1->edgepop-1:forwards_to",
				FromNodeID: "edgerelay-1",
				ToNodeID:   "edgepop-1",
				Kind:       "forwards_to",
			},
			{
				EdgeID:     "edgegate-1->polycore-1:ingest_tap",
				FromNodeID: "edgegate-1",
				ToNodeID:   "polycore-1",
				Kind:       "ingest_tap",
			},
		}
		mockGen.UpdateEdges(testEdges)
		
		log.Printf("[%s] Mock traffic generator enabled (DEV-ONLY) with %d test edges", cfg.ServiceName, len(testEdges))
	}

	httpSrv := &http.Server{
		Addr:    cfg.HTTPAddr,
		Handler: handler,
	}

	return &App{
		config:        cfg,
		httpServer:    httpSrv,
		mockGenerator: mockGen,
	}
}

// RunHTTP starts the HTTP server and blocks until context is cancelled.
func (a *App) RunHTTP(ctx context.Context) error {
	log.Printf("[%s] Starting HTTP server on %s", a.config.ServiceName, a.config.HTTPAddr)

	errCh := make(chan error, 1)
	go func() {
		if err := a.httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			errCh <- err
		}
	}()

	select {
	case <-ctx.Done():
		log.Printf("[%s] Shutting down HTTP server...", a.config.ServiceName)
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		return a.httpServer.Shutdown(shutdownCtx)
	case err := <-errCh:
		return err
	}
}

// Shutdown performs graceful shutdown of all services.
func (a *App) Shutdown(ctx context.Context) error {
	log.Printf("[%s] Shutting down...", a.config.ServiceName)
	
	shutdownCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()

	if a.httpServer != nil {
		if err := a.httpServer.Shutdown(shutdownCtx); err != nil {
			return err
		}
	}

	if a.mockGenerator != nil {
		a.mockGenerator.Close()
	}

	return nil
}
