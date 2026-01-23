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
type TrafficFlow struct {
	FlowID         string  `json:"flow_id"`
	EdgeID         string  `json:"edge_id"`
	BitrateBps     uint64  `json:"bitrate_bps,omitempty"`
	Pps            float64 `json:"pps,omitempty"`
	LossPct        float64 `json:"loss_pct,omitempty"`
	JitterMs       float64 `json:"jitter_ms,omitempty"`
	Severity       string  `json:"severity,omitempty"`
	UpdatedAtUnixMs int64  `json:"updated_at_unix_ms,omitempty"`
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

// Builder builds graphs from multiple sources.
type Builder struct {
	nodeSources []NodeSource
	edgeSources []EdgeSource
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

	return &Graph{
		Nodes: nodes,
		Edges: edges,
		Flows: []*TrafficFlow{}, // Empty for now
	}, nil
}
