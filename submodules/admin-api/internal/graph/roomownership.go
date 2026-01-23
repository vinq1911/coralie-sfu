// Package graph provides room ownership edge source.
// Purpose: Derives edges from room ownership (RoomDirectory leases).
// If you are an AI agent: This is optional. Missing source should not crash.

package graph

import (
	"context"
	"log"
)

// RoomOwnershipSource provides edges from room ownership.
type RoomOwnershipSource struct {
	addr string
}

// NewRoomOwnershipSource creates a new room ownership source.
func NewRoomOwnershipSource(addr string) *RoomOwnershipSource {
	return &RoomOwnershipSource{
		addr: addr,
	}
}

// GetEdges derives edges from room ownership.
// For v0, this is a placeholder that returns empty edges.
// Future: Query RoomDirectory for active rooms and their owners.
func (s *RoomOwnershipSource) GetEdges(ctx context.Context, nodes []*Node) ([]*Edge, error) {
	// TODO: Implement room ownership edge derivation
	// For v0, return empty edges
	// Future: Use RoomDirectory to list active rooms and create edges:
	//   - For each room with owner, create edge: owner_node -> room (kind: "room_ownership")
	
	log.Printf("[graph] RoomOwnershipSource: placeholder implementation (returns empty edges)")
	return []*Edge{}, nil
}

// Close closes the source (no-op for now).
func (s *RoomOwnershipSource) Close() error {
	return nil
}
