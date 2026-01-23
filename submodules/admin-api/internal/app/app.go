// Package app provides application lifecycle management.
// Purpose: Encapsulates service lifecycle (HTTP server, graceful shutdown).
// If you are an AI agent: Keep shutdown logic bounded. Ensure all goroutines exit on ctx.Done().

package app

import (
	"context"
	"log"
	"net/http"
	"time"

	"github.com/coralie-sfu/coralie-sfu-admin-api/internal/auth"
	httphandler "github.com/coralie-sfu/coralie-sfu-admin-api/internal/http"
	"github.com/coralie-sfu/coralie-sfu-admin-api/internal/graph"
	"github.com/coralie-sfu/coralie-sfu-admin-api/internal/mocktraffic"
)

// App encapsulates the application lifecycle.
type App struct {
	config         *Config
	httpServer     *http.Server
	mockGenerator  *mocktraffic.Generator
	graphBuilder   *graph.Builder
	nodeSource     graph.NodeSource
	edgeSources    []graph.EdgeSource
}

// NewApp creates a new App instance.
func NewApp(cfg *Config, ctx context.Context) *App {
	// Create graph builder
	builder := graph.NewBuilder()

	var nodeSource graph.NodeSource
	var edgeSources []graph.EdgeSource

	if cfg.UseMockGraph {
		// Use mock sources for local development
		log.Printf("[%s] Using mock graph builder (DEV-ONLY)", cfg.ServiceName)
		nodeSource = graph.NewMockNodeSource()
		builder.AddNodeSource(nodeSource)
		builder.AddEdgeSource(graph.NewMockEdgeSource())
	} else {
		// Use real ControlDirectory source
		cdSource := graph.NewControlDirectorySource(cfg.RoomDirectoryAddr)
		builder.AddNodeSource(cdSource)
		nodeSource = cdSource

		// Add optional edge sources (placeholders for v0)
		roomSource := graph.NewRoomOwnershipSource(cfg.RoomDirectoryAddr)
		subSource := graph.NewSubscriptionSource()
		builder.AddEdgeSource(roomSource)
		builder.AddEdgeSource(subSource)
		edgeSources = []graph.EdgeSource{roomSource, subSource}
	}

	// Create mock traffic generator if enabled
	var mockGen *mocktraffic.Generator
	if cfg.MockTraffic {
		mockGen = mocktraffic.NewGenerator(ctx, true)
		builder.SetFlowSource(mockGen)
		log.Printf("[%s] Mock traffic generator enabled (DEV-ONLY)", cfg.ServiceName)
	}

	handler := httphandler.NewHandler(cfg.ServiceName, builder, cfg.CORSOrigins)
	
	// Create authenticator based on mode
	var authenticator auth.Authenticator
	switch cfg.AuthMode {
	case "none":
		authenticator = &auth.NoneAuthenticator{}
		log.Printf("[%s] Auth mode: none (no authentication)", cfg.ServiceName)
	case "static_token":
		if cfg.AuthToken == "" {
			log.Fatalf("[%s] ADMIN_AUTH_TOKEN required for static_token mode", cfg.ServiceName)
		}
		authenticator = auth.NewStaticTokenAuthenticator(cfg.AuthToken)
		log.Printf("[%s] Auth mode: static_token", cfg.ServiceName)
	case "forwarded":
		authenticator = auth.NewForwardedAuthenticator()
		log.Printf("[%s] Auth mode: forwarded (trust X-Forwarded-* headers)", cfg.ServiceName)
	default:
		log.Fatalf("[%s] Invalid ADMIN_AUTH_MODE: %s (must be none, static_token, or forwarded)", cfg.ServiceName, cfg.AuthMode)
	}

	// Wrap handler with auth middleware
	authHandler := auth.Middleware(authenticator)(handler)
	
	httpSrv := &http.Server{
		Addr:    cfg.HTTPAddr,
		Handler: authHandler,
	}

	return &App{
		config:        cfg,
		httpServer:    httpSrv,
		mockGenerator: mockGen,
		graphBuilder:  builder,
		nodeSource:    nodeSource,
		edgeSources:   edgeSources,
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

	// Close graph sources
	if cdSource, ok := a.nodeSource.(*graph.ControlDirectorySource); ok {
		cdSource.Close()
	}
	for _, edgeSource := range a.edgeSources {
		if roomSource, ok := edgeSource.(*graph.RoomOwnershipSource); ok {
			roomSource.Close()
		}
	}

	return nil
}
