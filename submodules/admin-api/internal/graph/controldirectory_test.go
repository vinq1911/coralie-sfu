// Package graph provides unit tests for ControlDirectory source.
// Purpose: Validate node fetching from ControlDirectory.
// If you are an AI agent: Tests use fake in-process server when possible.

package graph

import (
	"context"
	"net"
	"testing"
	"time"

	"google.golang.org/grpc"

	sfuv1 "github.com/coralie-sfu/coralie-sfu-workdir/docs/protocol/proto/gen"
)

// fakeControlDirectoryServer is a minimal fake server for testing.
type fakeControlDirectoryServer struct {
	sfuv1.UnimplementedControlDirectoryServer
	instances []*sfuv1.InstanceEntry
}

func (s *fakeControlDirectoryServer) ListInstances(ctx context.Context, req *sfuv1.ListInstancesRequest) (*sfuv1.ListInstancesResponse, error) {
	return &sfuv1.ListInstancesResponse{
		Instances: s.instances,
	}, nil
}

func TestControlDirectorySourceGetNodes(t *testing.T) {
	// Create fake server
	lis, err := net.Listen("tcp", ":0")
	if err != nil {
		t.Fatalf("Failed to listen: %v", err)
	}

	server := grpc.NewServer()
	fakeServer := &fakeControlDirectoryServer{
		instances: []*sfuv1.InstanceEntry{
			{
				Instance: &sfuv1.InstanceInfo{
					InstanceId:      "polycore-1",
					ServiceType:     sfuv1.ServiceType_SERVICE_TYPE_POLYCORE,
					Version:         "0.1.0",
					AdvertisedAddrs: []string{"localhost:9092"},
					NodeId:          "node-1",
					Capabilities:    make(map[string]string),
				},
			},
			{
				Instance: &sfuv1.InstanceInfo{
					InstanceId:      "edgerelay-1",
					ServiceType:     sfuv1.ServiceType_SERVICE_TYPE_EDGERELAY,
					Version:         "0.1.0",
					AdvertisedAddrs: []string{"localhost:9091"},
					NodeId:          "node-1",
					Capabilities:    make(map[string]string),
				},
			},
		},
	}
	sfuv1.RegisterControlDirectoryServer(server, fakeServer)

	go server.Serve(lis)
	defer server.Stop()

	// Get address
	addr := lis.Addr().String()

	// Create source and fetch nodes
	source := NewControlDirectorySource(addr)
	defer source.Close()

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()

	nodes, err := source.GetNodes(ctx)
	if err != nil {
		t.Fatalf("Failed to get nodes: %v", err)
	}

	if len(nodes) != 2 {
		t.Fatalf("Expected 2 nodes, got %d", len(nodes))
	}

	// Check first node
	if nodes[0].ID != "polycore-1" {
		t.Errorf("Expected node ID 'polycore-1', got '%s'", nodes[0].ID)
	}
	if nodes[0].ServiceType != "polycore" {
		t.Errorf("Expected service type 'polycore', got '%s'", nodes[0].ServiceType)
	}

	// Check second node
	if nodes[1].ID != "edgerelay-1" {
		t.Errorf("Expected node ID 'edgerelay-1', got '%s'", nodes[1].ID)
	}
	if nodes[1].ServiceType != "edgerelay" {
		t.Errorf("Expected service type 'edgerelay', got '%s'", nodes[1].ServiceType)
	}
}

func TestControlDirectorySourceServiceTypeConversion(t *testing.T) {
	// Test all service types
	testCases := []struct {
		serviceType sfuv1.ServiceType
		expected    string
	}{
		{sfuv1.ServiceType_SERVICE_TYPE_EDGEGATE, "edgegate"},
		{sfuv1.ServiceType_SERVICE_TYPE_POLYCORE, "polycore"},
		{sfuv1.ServiceType_SERVICE_TYPE_EDGERELAY, "edgerelay"},
		{sfuv1.ServiceType_SERVICE_TYPE_EDGEPOP, "edgepop"},
		{sfuv1.ServiceType_SERVICE_TYPE_STREAMCASTER, "streamcaster"},
		{sfuv1.ServiceType_SERVICE_TYPE_ROOMDIRECTORY, "roomdirectory"},
		{sfuv1.ServiceType_SERVICE_TYPE_UNSPECIFIED, "unknown"},
	}

	for _, tc := range testCases {
		result := serviceTypeToString(tc.serviceType)
		if result != tc.expected {
			t.Errorf("ServiceType %v: expected '%s', got '%s'", tc.serviceType, tc.expected, result)
		}
	}
}
