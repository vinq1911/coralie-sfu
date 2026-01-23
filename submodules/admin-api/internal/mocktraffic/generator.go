// Package mocktraffic provides DEV-ONLY mock traffic flow generation.
// Purpose: Generates synthetic TrafficFlow metrics for admin UI development.
// Key responsibilities:
//   - Generate flows[] overlay from RelationshipEdge edges
//   - Vary metrics smoothly (sin wave + noise)
//   - Inject occasional severity spikes
//   - Maintain stable flow_id per edge_id
// Imports: context, time, sync, math, crypto/sha256, encoding/hex
// If you are an AI agent: This is DEV-ONLY. Never enable in production.
//   Flow IDs must be stable. Metrics must vary smoothly. All goroutines must exit on ctx.Done().

package mocktraffic

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"math"
	"math/rand"
	"sync"
	"time"
)

// RelationshipEdge represents an edge in the graph.
type RelationshipEdge struct {
	EdgeID     string
	FromNodeID string
	ToNodeID   string
	Kind       string // "program_sub", "forwards_to", "ingest_tap", etc.
	Metadata   map[string]interface{}
}

// TrafficFlow represents traffic metrics for a flow.
type TrafficFlow struct {
	FlowID         string  `json:"flow_id"`
	EdgeID         string  `json:"edge_id"`
	BitrateBps     uint64  `json:"bitrate_bps"`
	Pps            float64 `json:"pps"`
	LossPct        float64 `json:"loss_pct"`
	JitterMs       float64 `json:"jitter_ms"`
	Severity       string  `json:"severity"` // "ok", "warn", "error"
	UpdatedAtUnixMs int64  `json:"updated_at_unix_ms"`
}

// flowState tracks the current state of a flow for smooth variation.
type flowState struct {
	baseBitrate   float64 // Base bitrate for sin wave
	phase         float64 // Phase offset for sin wave
	lastUpdate    time.Time
	spikeUntil    *time.Time // When current spike ends (nil if no spike)
}

// Generator generates mock traffic flows.
type Generator struct {
	mu          sync.RWMutex
	flows       map[string]*TrafficFlow // flow_id -> TrafficFlow
	flowStates  map[string]*flowState   // flow_id -> flowState
	edges       map[string]*RelationshipEdge // edge_id -> RelationshipEdge
	ctx         context.Context
	cancel      context.CancelFunc
	wg          sync.WaitGroup
	tickInterval time.Duration
	enabled      bool
}

// NewGenerator creates a new mock traffic generator.
// enabled: whether generator is enabled (from ADMIN_MOCK_TRAFFIC env)
func NewGenerator(ctx context.Context, enabled bool) *Generator {
	genCtx, cancel := context.WithCancel(ctx)
	g := &Generator{
		flows:        make(map[string]*TrafficFlow),
		flowStates:   make(map[string]*flowState),
		edges:        make(map[string]*RelationshipEdge),
		ctx:          genCtx,
		cancel:       cancel,
		tickInterval: 500 * time.Millisecond,
		enabled:     enabled,
	}

	if enabled {
		g.wg.Add(1)
		go g.updateLoop()
	}

	return g
}

// UpdateEdges updates the set of edges (called when graph edges change).
// Only edges with media relationship kinds generate flows.
func (g *Generator) UpdateEdges(edges []*RelationshipEdge) {
	if !g.enabled {
		return
	}

	g.mu.Lock()
	defer g.mu.Unlock()

	// Media relationship kinds that generate flows
	mediaKinds := map[string]bool{
		"program_sub": true,
		"forwards_to": true,
		"ingest_tap":  true,
	}

	// Update edges map
	g.edges = make(map[string]*RelationshipEdge)
	for _, edge := range edges {
		if mediaKinds[edge.Kind] {
			g.edges[edge.EdgeID] = edge

			// Initialize flow if new
			flowID := generateFlowID(edge.EdgeID)
			if _, exists := g.flows[flowID]; !exists {
				// Initialize flow state with deterministic seed
				state := &flowState{
					baseBitrate: 1000000.0 + float64(hashToInt(edge.EdgeID)%5000000), // 1-6 Mbps base
					phase:       float64(hashToInt(edge.EdgeID)%628) / 100.0, // 0-2π phase
					lastUpdate:  time.Now(),
				}
				g.flowStates[flowID] = state

				// Create initial flow
				g.flows[flowID] = &TrafficFlow{
					FlowID:         flowID,
					EdgeID:         edge.EdgeID,
					BitrateBps:     0,
					Pps:            0.0,
					LossPct:        0.0,
					JitterMs:       0.0,
					Severity:       "ok",
					UpdatedAtUnixMs: time.Now().UnixMilli(),
				}
			}
		}
	}

	// Remove flows for edges that no longer exist
	for flowID, flow := range g.flows {
		if _, exists := g.edges[flow.EdgeID]; !exists {
			delete(g.flows, flowID)
			delete(g.flowStates, flowID)
		}
	}
}

// GetFlows returns the current snapshot of flows.
func (g *Generator) GetFlows() []*TrafficFlow {
	if !g.enabled {
		return nil
	}

	g.mu.RLock()
	defer g.mu.RUnlock()

	flows := make([]*TrafficFlow, 0, len(g.flows))
	for _, flow := range g.flows {
		// Return a copy
		flows = append(flows, &TrafficFlow{
			FlowID:         flow.FlowID,
			EdgeID:         flow.EdgeID,
			BitrateBps:     flow.BitrateBps,
			Pps:            flow.Pps,
			LossPct:        flow.LossPct,
			JitterMs:       flow.JitterMs,
			Severity:       flow.Severity,
			UpdatedAtUnixMs: flow.UpdatedAtUnixMs,
		})
	}

	return flows
}

// Close stops the generator.
func (g *Generator) Close() {
	g.cancel()
	g.wg.Wait()
}

// updateLoop periodically updates flow metrics.
func (g *Generator) updateLoop() {
	defer g.wg.Done()

	ticker := time.NewTicker(g.tickInterval)
	defer ticker.Stop()

	for {
		select {
		case <-g.ctx.Done():
			return
		case <-ticker.C:
			g.updateFlows()
		}
	}
}

// updateFlows updates all flow metrics.
func (g *Generator) updateFlows() {
	g.mu.Lock()
	defer g.mu.Unlock()

	now := time.Now()

	for flowID, state := range g.flowStates {
		flow := g.flows[flowID]
		if flow == nil {
			continue
		}

		// Use deterministic PRNG seeded by flow_id
		rng := rand.New(rand.NewSource(int64(hashToInt(flowID))))

		// Calculate time-based sin wave for bitrate
		timePhase := float64(now.Unix()%3600) / 3600.0 * 2.0 * math.Pi // 1 hour cycle
		sinValue := math.Sin(timePhase + state.phase)
		
		// Bitrate: base + sin wave variation + noise
		bitrateVariation := state.baseBitrate * 0.3 * sinValue // ±30% variation
		noise := (rng.Float64() - 0.5) * state.baseBitrate * 0.1 // ±5% noise
		bitrateBps := uint64(state.baseBitrate + bitrateVariation + noise)
		if bitrateBps < 100000 {
			bitrateBps = 100000 // Minimum 100 kbps
		}

		// PPS: derived from bitrate (assume ~1200 bytes per packet average)
		avgPacketSize := 1200.0
		pps := float64(bitrateBps) / (avgPacketSize * 8.0)

		// Loss: low most of the time, occasional spike
		lossPct := 0.1 + rng.Float64()*0.5 // 0.1-0.6% normally
		if state.spikeUntil != nil && now.Before(*state.spikeUntil) {
			lossPct = 2.0 + rng.Float64()*3.0 // 2-5% during spike
		} else if rng.Float64() < 0.05 { // 5% chance to start spike
			spikeEnd := now.Add(5 * time.Second)
			state.spikeUntil = &spikeEnd
			lossPct = 2.0 + rng.Float64()*3.0
		} else {
			state.spikeUntil = nil
		}

		// Jitter: low most of the time, occasional spike
		jitterMs := 5.0 + rng.Float64()*10.0 // 5-15ms normally
		if state.spikeUntil != nil {
			jitterMs = 25.0 + rng.Float64()*25.0 // 25-50ms during spike
		}

		// Severity: based on thresholds
		severity := "ok"
		if lossPct >= 5.0 || jitterMs >= 50.0 {
			severity = "error"
		} else if lossPct >= 1.0 || jitterMs >= 20.0 {
			severity = "warn"
		}

		// Update flow
		flow.BitrateBps = bitrateBps
		flow.Pps = pps
		flow.LossPct = lossPct
		flow.JitterMs = jitterMs
		flow.Severity = severity
		flow.UpdatedAtUnixMs = now.UnixMilli()

		state.lastUpdate = now
	}
}

// generateFlowID generates a stable flow_id from edge_id.
func generateFlowID(edgeID string) string {
	hash := sha256.Sum256([]byte(edgeID))
	return "flow-" + hex.EncodeToString(hash[:8])
}

// hashToInt converts a string to a deterministic integer (for seeding).
func hashToInt(s string) int {
	hash := sha256.Sum256([]byte(s))
	result := 0
	for i := 0; i < 8; i++ {
		result = result<<8 | int(hash[i])
	}
	if result < 0 {
		result = -result
	}
	return result
}
