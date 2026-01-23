// Package graph provides mock graph builder for local development.
// Purpose: Provides mock nodes and edges when real sources are unavailable.
// If you are an AI agent: This is DEV-ONLY. Never use in production.

package graph

import (
	"context"
)

// MockNodeSource provides mock nodes.
type MockNodeSource struct{}

// NewMockNodeSource creates a new mock node source.
func NewMockNodeSource() *MockNodeSource {
	return &MockNodeSource{}
}

// GetNodes returns mock nodes.
func (s *MockNodeSource) GetNodes(ctx context.Context) ([]*Node, error) {
	return []*Node{
		{
			ID:          "polycore-1",
			ServiceType: "polycore",
			Version:     "0.1.0",
			Addresses:   []string{"localhost:9092"},
			NodeID:      "node-1",
		},
		{
			ID:          "edgerelay-1",
			ServiceType: "edgerelay",
			Version:     "0.1.0",
			Addresses:   []string{"localhost:9091"},
			NodeID:      "node-1",
		},
		{
			ID:          "edgepop-1",
			ServiceType: "edgepop",
			Version:     "0.1.0",
			Addresses:   []string{"localhost:8083"},
			NodeID:      "node-1",
		},
		{
			ID:          "edgegate-1",
			ServiceType: "edgegate",
			Version:     "0.1.0",
			Addresses:   []string{"localhost:8080"},
			NodeID:      "node-1",
		},
	}, nil
}

// MockEdgeSource provides mock edges.
type MockEdgeSource struct{}

// NewMockEdgeSource creates a new mock edge source.
func NewMockEdgeSource() *MockEdgeSource {
	return &MockEdgeSource{}
}

// GetEdges returns mock edges.
func (s *MockEdgeSource) GetEdges(ctx context.Context, nodes []*Node) ([]*Edge, error) {
	// Create edges based on node types
	edges := make([]*Edge, 0)

	nodeMap := make(map[string]*Node)
	for _, node := range nodes {
		nodeMap[node.ID] = node
	}

	// Room ownership: polycore -> room (placeholder)
	if polycore, exists := nodeMap["polycore-1"]; exists {
		edges = append(edges, &Edge{
			ID:         "edge-room-ownership-1",
			FromNodeID: polycore.ID,
			ToNodeID:   "room-1", // Placeholder room node
			Kind:       "room_ownership",
			Metadata: map[string]interface{}{
				"room_id": "room-1",
			},
		})
	}

	// Program subscription: edgerelay -> polycore
	if edgerelay, exists := nodeMap["edgerelay-1"]; exists {
		if polycore, exists := nodeMap["polycore-1"]; exists {
			edges = append(edges, &Edge{
				ID:         "edge-program-sub-1",
				FromNodeID: edgerelay.ID,
				ToNodeID:   polycore.ID,
				Kind:       "program_sub",
				Metadata: map[string]interface{}{
					"room_id": "room-1",
				},
			})
		}
	}

	// Forward: edgerelay -> edgepop
	if edgerelay, exists := nodeMap["edgerelay-1"]; exists {
		if edgepop, exists := nodeMap["edgepop-1"]; exists {
			edges = append(edges, &Edge{
				ID:         "edge-forward-1",
				FromNodeID: edgerelay.ID,
				ToNodeID:   edgepop.ID,
				Kind:       "forwards_to",
				Metadata: map[string]interface{}{
					"room_id": "room-1",
				},
			})
		}
	}

	// Ingest tap: edgegate -> polycore
	if edgegate, exists := nodeMap["edgegate-1"]; exists {
		if polycore, exists := nodeMap["polycore-1"]; exists {
			edges = append(edges, &Edge{
				ID:         "edge-ingest-tap-1",
				FromNodeID: edgegate.ID,
				ToNodeID:   polycore.ID,
				Kind:       "ingest_tap",
				Metadata: map[string]interface{}{
					"room_id": "room-1",
				},
			})
		}
	}

	return edges, nil
}
