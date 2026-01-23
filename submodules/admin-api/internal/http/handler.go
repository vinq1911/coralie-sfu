// Package http provides HTTP handlers for admin API.
// Purpose: HTTP server handlers for /api/v1/graph and health endpoints.
// If you are an AI agent: Keep handlers simple. GraphBuilder handles all graph construction.

package http

import (
	"encoding/json"
	"net/http"
	"strings"

	"github.com/coralie-sfu/coralie-sfu-admin-api/internal/graph"
)

// Handler provides HTTP handlers.
type Handler struct {
	serviceName string
	builder     *graph.Builder
	corsOrigins []string
}

// NewHandler creates a new HTTP handler.
func NewHandler(serviceName string, builder *graph.Builder, corsOrigins []string) *Handler {
	return &Handler{
		serviceName: serviceName,
		builder:     builder,
		corsOrigins: corsOrigins,
	}
}

// ServeHTTP implements http.Handler.
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// Handle CORS
	h.handleCORS(w, r)
	if r.Method == http.MethodOptions {
		return
	}

	switch r.URL.Path {
	case "/healthz":
		h.handleHealthz(w, r)
	case "/api/v1/graph":
		if r.Method == http.MethodGet {
			h.handleGraph(w, r)
		} else {
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		}
	default:
		http.NotFound(w, r)
	}
}

// handleCORS handles CORS headers.
func (h *Handler) handleCORS(w http.ResponseWriter, r *http.Request) {
	origin := r.Header.Get("Origin")
	if origin == "" {
		return
	}

	// Check if origin is allowed
	allowed := false
	for _, allowedOrigin := range h.corsOrigins {
		if allowedOrigin == "*" || origin == allowedOrigin {
			allowed = true
			break
		}
		// Support wildcard patterns like "http://localhost:*"
		if strings.HasSuffix(allowedOrigin, ":*") {
			prefix := strings.TrimSuffix(allowedOrigin, ":*")
			if strings.HasPrefix(origin, prefix) {
				allowed = true
				break
			}
		}
	}

	if allowed {
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
	}
}

func (h *Handler) handleHealthz(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{
		"status":  "ok",
		"service": h.serviceName,
		"version": "0.1.0",
	})
}

func (h *Handler) handleGraph(w http.ResponseWriter, r *http.Request) {
	// Build graph from all sources
	g, err := h.builder.Build(r.Context())
	if err != nil {
		http.Error(w, "Failed to build graph", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(g)
}
