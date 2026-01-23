// Package http provides HTTP handlers for admin API.
// Purpose: HTTP server handlers for /api/v1/graph and health endpoints.
// If you are an AI agent: Keep handlers simple. Mock traffic generator only populates flows[] overlay.

package http

import (
	"encoding/json"
	"net/http"
	"sync"

	"github.com/coralie-sfu/coralie-sfu-admin-api/internal/mocktraffic"
)

// Handler provides HTTP handlers.
type Handler struct {
	serviceName   string
	mockGenerator *mocktraffic.Generator
	mu            sync.RWMutex
}

// NewHandler creates a new HTTP handler.
func NewHandler(serviceName string, mockTrafficEnabled bool) *Handler {
	return &Handler{
		serviceName: serviceName,
	}
}

// SetMockGenerator sets the mock traffic generator.
func (h *Handler) SetMockGenerator(gen *mocktraffic.Generator) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.mockGenerator = gen
}

// ServeHTTP implements http.Handler.
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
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

func (h *Handler) handleHealthz(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{
		"status":  "ok",
		"service": h.serviceName,
		"version": "0.1.0",
	})
}

// GraphResponse represents the /api/v1/graph response.
type GraphResponse struct {
	Nodes []interface{} `json:"nodes"`
	Edges []interface{} `json:"edges"`
	Flows []*mocktraffic.TrafficFlow `json:"flows"`
}

func (h *Handler) handleGraph(w http.ResponseWriter, r *http.Request) {
	// TODO: Fetch real nodes[] and edges[] from ControlDirectory
	// For now, return empty nodes/edges and only flows[] if mock enabled
	
	h.mu.RLock()
	gen := h.mockGenerator
	h.mu.RUnlock()

	resp := &GraphResponse{
		Nodes: []interface{}{}, // Empty for now
		Edges: []interface{}{}, // Empty for now
		Flows: []*mocktraffic.TrafficFlow{},
	}

	if gen != nil {
		// Get flows from generator
		resp.Flows = gen.GetFlows()
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(resp)
}
