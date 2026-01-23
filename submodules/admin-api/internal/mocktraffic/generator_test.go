// Package mocktraffic provides unit tests for mock traffic generator.
// Purpose: Validate flow_id stability and clean shutdown.
// If you are an AI agent: Tests must validate deterministic behavior and context cancellation.

package mocktraffic

import (
	"context"
	"testing"
	"time"
)

func TestFlowIDStability(t *testing.T) {
	edgeID := "polycore-1->edgerelay-1:program_sub"
	
	// Generate flow_id multiple times
	flowID1 := generateFlowID(edgeID)
	flowID2 := generateFlowID(edgeID)
	flowID3 := generateFlowID(edgeID)

	// Flow ID must be stable
	if flowID1 != flowID2 || flowID2 != flowID3 {
		t.Errorf("Flow ID not stable: %s != %s != %s", flowID1, flowID2, flowID3)
	}

	// Flow ID must be different for different edge IDs
	edgeID2 := "polycore-2->edgerelay-1:program_sub"
	flowID4 := generateFlowID(edgeID2)
	if flowID1 == flowID4 {
		t.Errorf("Flow ID collision: %s == %s", flowID1, flowID4)
	}
}

func TestGeneratorStableFlowIDs(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	gen := NewGenerator(ctx, true)
	defer gen.Close()

	// Create test edges
	edges := []*RelationshipEdge{
		{
			EdgeID:     "edge1",
			FromNodeID: "node1",
			ToNodeID:   "node2",
			Kind:       "program_sub",
		},
		{
			EdgeID:     "edge2",
			FromNodeID: "node2",
			ToNodeID:   "node3",
			Kind:       "forwards_to",
		},
	}

	// Update edges
	gen.UpdateEdges(edges)

	// Wait for initial update
	time.Sleep(600 * time.Millisecond)

	// Get flows
	flows1 := gen.GetFlows()
	if len(flows1) != 2 {
		t.Fatalf("Expected 2 flows, got %d", len(flows1))
	}

	// Update edges again (same edges)
	gen.UpdateEdges(edges)
	time.Sleep(100 * time.Millisecond)

	flows2 := gen.GetFlows()
	if len(flows2) != 2 {
		t.Fatalf("Expected 2 flows, got %d", len(flows2))
	}

	// Flow IDs must be stable
	flowIDMap1 := make(map[string]string)
	for _, flow := range flows1 {
		flowIDMap1[flow.EdgeID] = flow.FlowID
	}

	flowIDMap2 := make(map[string]string)
	for _, flow := range flows2 {
		flowIDMap2[flow.EdgeID] = flow.FlowID
	}

	for edgeID, flowID1 := range flowIDMap1 {
		flowID2, exists := flowIDMap2[edgeID]
		if !exists {
			t.Errorf("Flow missing for edge %s", edgeID)
			continue
		}
		if flowID1 != flowID2 {
			t.Errorf("Flow ID changed for edge %s: %s -> %s", edgeID, flowID1, flowID2)
		}
	}
}

func TestGeneratorNonNegativeMetrics(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	gen := NewGenerator(ctx, true)
	defer gen.Close()

	edges := []*RelationshipEdge{
		{
			EdgeID:     "edge1",
			FromNodeID: "node1",
			ToNodeID:   "node2",
			Kind:       "program_sub",
		},
	}

	gen.UpdateEdges(edges)
	time.Sleep(600 * time.Millisecond)

	flows := gen.GetFlows()
	if len(flows) != 1 {
		t.Fatalf("Expected 1 flow, got %d", len(flows))
	}

	flow := flows[0]
	if flow.BitrateBps < 0 {
		t.Errorf("Negative bitrate: %d", flow.BitrateBps)
	}
	if flow.Pps < 0 {
		t.Errorf("Negative pps: %f", flow.Pps)
	}
	if flow.LossPct < 0 {
		t.Errorf("Negative loss: %f", flow.LossPct)
	}
	if flow.JitterMs < 0 {
		t.Errorf("Negative jitter: %f", flow.JitterMs)
	}
}

func TestGeneratorContextCancellation(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())

	gen := NewGenerator(ctx, true)

	edges := []*RelationshipEdge{
		{
			EdgeID:     "edge1",
			FromNodeID: "node1",
			ToNodeID:   "node2",
			Kind:       "program_sub",
		},
	}

	gen.UpdateEdges(edges)
	time.Sleep(100 * time.Millisecond)

	// Cancel context
	cancel()

	// Close should return quickly
	done := make(chan struct{})
	go func() {
		gen.Close()
		close(done)
	}()

	select {
	case <-done:
		// Success
	case <-time.After(2 * time.Second):
		t.Fatal("Generator did not stop on context cancel")
	}
}

func TestGeneratorIgnoresNonMediaEdges(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	gen := NewGenerator(ctx, true)
	defer gen.Close()

	edges := []*RelationshipEdge{
		{
			EdgeID:     "edge1",
			FromNodeID: "node1",
			ToNodeID:   "node2",
			Kind:       "program_sub", // Media edge
		},
		{
			EdgeID:     "edge2",
			FromNodeID: "node2",
			ToNodeID:   "node3",
			Kind:       "metadata", // Non-media edge
		},
	}

	gen.UpdateEdges(edges)
	time.Sleep(600 * time.Millisecond)

	flows := gen.GetFlows()
	if len(flows) != 1 {
		t.Fatalf("Expected 1 flow (only media edge), got %d", len(flows))
	}

	if flows[0].EdgeID != "edge1" {
		t.Errorf("Expected flow for edge1, got %s", flows[0].EdgeID)
	}
}
