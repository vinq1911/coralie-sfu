// Package graph provides graph building from multiple sources.
// Purpose: Builds cluster graph (nodes, edges, flows) from ControlDirectory and other sources.
// Key responsibilities:
//   - Aggregate nodes from ControlDirectory
//   - Derive edges from room ownership and subscriptions
//   - Support pluggable sources
//   - Provide stable, sorted output
// Imports: context, sync, sort
// If you are an AI agent: Graph output must be stable and deterministic (sorted).
//   Sources are pluggable; missing sources return empty arrays, not errors.

package graph

import (
	"context"
	"sort"
	"sync"
)

// Node represents a service instance node.
type Node struct {
	ID          string            `json:"id"`
	ServiceType string            `json:"service_type"`
	Version     string            `json:"version"`
	Addresses   []string          `json:"addresses"`
	NodeID      string            `json:"node_id,omitempty"`
	Capabilities map[string]string `json:"capabilities,omitempty"`
}

// Edge represents a relationship between nodes.
type Edge struct {
	ID         string                 `json:"id"`
	FromNodeID string                 `json:"from_node_id"`
	ToNodeID   string                 `json:"to_node_id"`
	Kind       string                 `json:"kind"` // "room_ownership", "program_sub", etc.
	Metadata   map[string]interface{} `json:"metadata,omitempty"`
}

// TrafficFlow represents traffic metrics (overlay, not topology).
// Matches the canonical TrafficFlow schema from docs/control-plane/traffic-flow.md
type TrafficFlow struct {
	ID             string                 `json:"id"`                // stable flow identifier
	EdgeID         string                 `json:"edge_id"`           // references RelationshipEdge.id
	FromInstanceID string                 `json:"from_instance_id"`
	ToInstanceID   string                 `json:"to_instance_id"`
	Direction      string                 `json:"direction"`         // "forward" | "bidirectional"
	Protocol       string                 `json:"protocol"`          // "rtp" | "rtcp" | "webrtc" | "grpc" | "udp" | "rtmp"
	Metrics        TrafficMetrics         `json:"metrics"`
	Window         TrafficWindow          `json:"window"`
	Severity       string                 `json:"severity"`          // "ok" | "warn" | "critical"
	Labels         map[string]interface{} `json:"labels,omitempty"`
}

// TrafficMetrics contains traffic metric values.
type TrafficMetrics struct {
	BitrateBps    float64  `json:"bitrate_bps"`   // averaged
	PacketsPerSec float64  `json:"packets_per_sec"`
	PacketLossPct float64  `json:"packet_loss_pct"` // over window
	JitterMs      float64  `json:"jitter_ms"`     // RFC3550-style
	RttMs         *float64 `json:"rtt_ms,omitempty"` // optional
}

// TrafficWindow describes the aggregation window.
type TrafficWindow struct {
	DurationMs  int64 `json:"duration_ms"`   // aggregation window
	SampleCount int64 `json:"sample_count"`  // number of samples
}

// Graph represents the complete cluster graph.
type Graph struct {
	Nodes []*Node        `json:"nodes"`
	Edges []*Edge        `json:"edges"`
	Flows []*TrafficFlow `json:"flows"` // Overlay, not topology
}

// NodeSource provides nodes.
type NodeSource interface {
	GetNodes(ctx context.Context) ([]*Node, error)
}

// EdgeSource provides edges.
type EdgeSource interface {
	GetEdges(ctx context.Context, nodes []*Node) ([]*Edge, error)
}

// FlowSource provides traffic flows (overlay).
type FlowSource interface {
	GetFlows() []*TrafficFlow
	UpdateEdges(edges []*Edge) // Called when edges change
}

// Builder builds graphs from multiple sources.
type Builder struct {
	nodeSources []NodeSource
	edgeSources []EdgeSource
	flowSource  FlowSource // Optional flow source (mock traffic generator)
	mu          sync.RWMutex
}

// NewBuilder creates a new graph builder.
func NewBuilder() *Builder {
	return &Builder{
		nodeSources: make([]NodeSource, 0),
		edgeSources: make([]EdgeSource, 0),
	}
}

// AddNodeSource adds a node source.
func (b *Builder) AddNodeSource(source NodeSource) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.nodeSources = append(b.nodeSources, source)
}

// AddEdgeSource adds an edge source.
func (b *Builder) AddEdgeSource(source EdgeSource) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.edgeSources = append(b.edgeSources, source)
}

// SetFlowSource sets the flow source (mock traffic generator).
func (b *Builder) SetFlowSource(source FlowSource) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.flowSource = source
}

// Build builds the graph from all sources.
// Returns stable, sorted output.
func (b *Builder) Build(ctx context.Context) (*Graph, error) {
	b.mu.RLock()
	nodeSources := b.nodeSources
	edgeSources := b.edgeSources
	b.mu.RUnlock()

	// Collect nodes from all sources
	nodeMap := make(map[string]*Node)
	for _, source := range nodeSources {
		nodes, err := source.GetNodes(ctx)
		if err != nil {
			// Log but continue with other sources
			continue
		}
		for _, node := range nodes {
			nodeMap[node.ID] = node
		}
	}

	// Convert to sorted slice
	nodes := make([]*Node, 0, len(nodeMap))
	for _, node := range nodeMap {
		nodes = append(nodes, node)
	}
	sort.Slice(nodes, func(i, j int) bool {
		return nodes[i].ID < nodes[j].ID
	})

	// Collect edges from all sources
	edges := make([]*Edge, 0)
	for _, source := range edgeSources {
		edgeList, err := source.GetEdges(ctx, nodes)
		if err != nil {
			// Log but continue with other sources
			continue
		}
		edges = append(edges, edgeList...)
	}

	// Sort edges by ID
	sort.Slice(edges, func(i, j int) bool {
		return edges[i].ID < edges[j].ID
	})

	// Update flow source with current edges (if available)
	b.mu.RLock()
	flowSource := b.flowSource
	b.mu.RUnlock()
	
	if flowSource != nil {
		flowSource.UpdateEdges(edges)
	}

	// Get flows from flow source (if available)
	flows := []*TrafficFlow{}
	if flowSource != nil {
		flows = flowSource.GetFlows()
		// Sort flows by ID for stability
		sort.Slice(flows, func(i, j int) bool {
			return flows[i].ID < flows[j].ID
		})
	}

	return &Graph{
		Nodes: nodes,
		Edges: edges,
		Flows: flows,
	}, nil
}
