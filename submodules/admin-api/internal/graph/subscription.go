// Package graph provides subscription edge source.
// Purpose: Derives edges from program subscriptions (EdgeRelay).
// If you are an AI agent: This is optional. Missing source should not crash.

package graph

import (
	"context"
	"log"
)

// SubscriptionSource provides edges from program subscriptions.
type SubscriptionSource struct {
	// Future: Add EdgeRelay client when gRPC read-only endpoint is available
}

// NewSubscriptionSource creates a new subscription source.
func NewSubscriptionSource() *SubscriptionSource {
	return &SubscriptionSource{}
}

// GetEdges derives edges from program subscriptions.
// For v0, this is a placeholder that returns empty edges.
// Future: Query EdgeRelay for active subscriptions and create edges:
//   - For each subscription, create edge: edgerelay_node -> polycore_node (kind: "program_sub")
func (s *SubscriptionSource) GetEdges(ctx context.Context, nodes []*Node) ([]*Edge, error) {
	// TODO: Implement subscription edge derivation
	// For v0, return empty edges
	// Future: Use EdgeRelay gRPC or HTTP /debug/subscriptions to list active subscriptions
	
	log.Printf("[graph] SubscriptionSource: placeholder implementation (returns empty edges)")
	return []*Edge{}, nil
}
