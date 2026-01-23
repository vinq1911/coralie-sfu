// Package graph provides unit tests for graph builder.
// Purpose: Validate stable, deterministic graph output.
// If you are an AI agent: Tests must ensure sorted output and stability.

package graph

import (
	"context"
	"encoding/json"
	"testing"
)

func TestBuilderStableOutput(t *testing.T) {
	builder := NewBuilder()

	// Add mock sources
	builder.AddNodeSource(NewMockNodeSource())
	builder.AddEdgeSource(NewMockEdgeSource())

	// Build graph multiple times
	ctx := context.Background()
	g1, err := builder.Build(ctx)
	if err != nil {
		t.Fatalf("Failed to build graph: %v", err)
	}

	g2, err := builder.Build(ctx)
	if err != nil {
		t.Fatalf("Failed to build graph: %v", err)
	}

	// Serialize to JSON for comparison
	json1, err := json.Marshal(g1)
	if err != nil {
		t.Fatalf("Failed to marshal graph 1: %v", err)
	}

	json2, err := json.Marshal(g2)
	if err != nil {
		t.Fatalf("Failed to marshal graph 2: %v", err)
	}

	// Output must be identical
	if string(json1) != string(json2) {
		t.Errorf("Graph output not stable:\n%s\nvs\n%s", string(json1), string(json2))
	}
}

func TestBuilderSortedNodes(t *testing.T) {
	builder := NewBuilder()
	builder.AddNodeSource(NewMockNodeSource())
	builder.AddEdgeSource(NewMockEdgeSource())

	ctx := context.Background()
	g, err := builder.Build(ctx)
	if err != nil {
		t.Fatalf("Failed to build graph: %v", err)
	}

	// Nodes must be sorted by ID
	for i := 1; i < len(g.Nodes); i++ {
		if g.Nodes[i-1].ID >= g.Nodes[i].ID {
			t.Errorf("Nodes not sorted: %s >= %s", g.Nodes[i-1].ID, g.Nodes[i].ID)
		}
	}
}

func TestBuilderSortedEdges(t *testing.T) {
	builder := NewBuilder()
	builder.AddNodeSource(NewMockNodeSource())
	builder.AddEdgeSource(NewMockEdgeSource())

	ctx := context.Background()
	g, err := builder.Build(ctx)
	if err != nil {
		t.Fatalf("Failed to build graph: %v", err)
	}

	// Edges must be sorted by ID
	for i := 1; i < len(g.Edges); i++ {
		if g.Edges[i-1].ID >= g.Edges[i].ID {
			t.Errorf("Edges not sorted: %s >= %s", g.Edges[i-1].ID, g.Edges[i].ID)
		}
	}
}

func TestBuilderEmptyFlows(t *testing.T) {
	builder := NewBuilder()
	builder.AddNodeSource(NewMockNodeSource())
	builder.AddEdgeSource(NewMockEdgeSource())

	ctx := context.Background()
	g, err := builder.Build(ctx)
	if err != nil {
		t.Fatalf("Failed to build graph: %v", err)
	}

	// Flows must be empty array (not nil)
	if g.Flows == nil {
		t.Error("Flows is nil, expected empty array")
	}
	if len(g.Flows) != 0 {
		t.Errorf("Expected empty flows array, got %d flows", len(g.Flows))
	}
}

func TestBuilderMultipleNodeSources(t *testing.T) {
	builder := NewBuilder()

	// Add multiple node sources (should deduplicate by ID)
	builder.AddNodeSource(NewMockNodeSource())
	builder.AddNodeSource(NewMockNodeSource()) // Duplicate

	ctx := context.Background()
	g, err := builder.Build(ctx)
	if err != nil {
		t.Fatalf("Failed to build graph: %v", err)
	}

	// Should have same number of nodes (deduplicated)
	expectedCount := 4 // From MockNodeSource
	if len(g.Nodes) != expectedCount {
		t.Errorf("Expected %d nodes (deduplicated), got %d", expectedCount, len(g.Nodes))
	}
}

func TestBuilderMultipleEdgeSources(t *testing.T) {
	builder := NewBuilder()
	builder.AddNodeSource(NewMockNodeSource())
	builder.AddEdgeSource(NewMockEdgeSource())
	builder.AddEdgeSource(NewMockEdgeSource()) // Duplicate

	ctx := context.Background()
	g, err := builder.Build(ctx)
	if err != nil {
		t.Fatalf("Failed to build graph: %v", err)
	}

	// Should have edges from both sources (not deduplicated, as they may have different IDs)
	if len(g.Edges) == 0 {
		t.Error("Expected edges from mock sources")
	}
}
