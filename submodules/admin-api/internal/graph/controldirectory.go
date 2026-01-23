// Package graph provides ControlDirectory node source.
// Purpose: Fetches nodes from ControlDirectory ListInstances.
// If you are an AI agent: Handle gRPC errors gracefully. Missing ControlDirectory should not crash.

package graph

import (
	"context"
	"fmt"
	"log"

	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"

	sfuv1 "github.com/coralie-sfu/coralie-sfu-workdir/docs/protocol/proto/gen"
)

// ControlDirectorySource provides nodes from ControlDirectory.
type ControlDirectorySource struct {
	addr   string
	conn   *grpc.ClientConn
	client sfuv1.ControlDirectoryClient
}

// NewControlDirectorySource creates a new ControlDirectory source.
func NewControlDirectorySource(addr string) *ControlDirectorySource {
	return &ControlDirectorySource{
		addr: addr,
	}
}

// GetNodes fetches nodes from ControlDirectory.
func (s *ControlDirectorySource) GetNodes(ctx context.Context) ([]*Node, error) {
	// Connect if not connected
	if s.conn == nil {
		conn, err := grpc.NewClient(s.addr, grpc.WithTransportCredentials(insecure.NewCredentials()))
		if err != nil {
			return nil, fmt.Errorf("failed to connect to ControlDirectory: %w", err)
		}
		s.conn = conn
		s.client = sfuv1.NewControlDirectoryClient(conn)
	}

	// List all instances
	resp, err := s.client.ListInstances(ctx, &sfuv1.ListInstancesRequest{
		ServiceType: sfuv1.ServiceType_SERVICE_TYPE_UNSPECIFIED, // All types
	})
	if err != nil {
		log.Printf("[graph] Failed to list instances: %v", err)
		return nil, err
	}

	// Convert to nodes
	nodes := make([]*Node, 0, len(resp.Instances))
	for _, entry := range resp.Instances {
		if entry.Instance == nil {
			continue
		}
		inst := entry.Instance

		// Convert service type to string
		serviceType := serviceTypeToString(inst.ServiceType)

		node := &Node{
			ID:          inst.InstanceId,
			ServiceType: serviceType,
			Version:     inst.Version,
			Addresses:   inst.AdvertisedAddrs,
			NodeID:      inst.NodeId,
			Capabilities: inst.Capabilities,
		}
		nodes = append(nodes, node)
	}

	return nodes, nil
}

// Close closes the gRPC connection.
func (s *ControlDirectorySource) Close() error {
	if s.conn != nil {
		return s.conn.Close()
	}
	return nil
}

// serviceTypeToString converts ServiceType enum to string.
func serviceTypeToString(st sfuv1.ServiceType) string {
	switch st {
	case sfuv1.ServiceType_SERVICE_TYPE_EDGEGATE:
		return "edgegate"
	case sfuv1.ServiceType_SERVICE_TYPE_POLYCORE:
		return "polycore"
	case sfuv1.ServiceType_SERVICE_TYPE_EDGERELAY:
		return "edgerelay"
	case sfuv1.ServiceType_SERVICE_TYPE_EDGEPOP:
		return "edgepop"
	case sfuv1.ServiceType_SERVICE_TYPE_STREAMCASTER:
		return "streamcaster"
	case sfuv1.ServiceType_SERVICE_TYPE_ROOMDIRECTORY:
		return "roomdirectory"
	default:
		return "unknown"
	}
}
