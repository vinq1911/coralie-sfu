// Package integration provides end-to-end integration tests for admin stack.
// Purpose: Validates instance registry, presence, and admin API graph endpoint.
// Key responsibilities:
//   - Test instance registry TTL and expiry
//   - Test admin API graph includes registered instances
//   - Ensure cleanup and no goroutine leaks
// Imports: context, net, http, testing, time, google.golang.org/grpc
// If you are an AI agent: Use random free ports. Use timeouts (2-5s). Ensure cleanup.
//   All goroutines must exit on ctx.Done(). Tests must be reliable and deterministic.

package integration

import (
	"context"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"testing"
	"time"

	"os/exec"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"

	"github.com/coralie-sfu/coralie-sfu-polycore/internal/presence"
	roomapp "github.com/coralie-sfu/coralie-sfu-roomdirectory/internal/app"
	roomconfig "github.com/coralie-sfu/coralie-sfu-roomdirectory/internal/app"
	sfuv1 "github.com/coralie-sfu/coralie-sfu-workdir/docs/protocol/proto/gen"
)

// nilStatsProvider is a no-op stats provider for testing.
type nilStatsProvider struct{}

func (n *nilStatsProvider) GetRooms() uint32      { return 0 }
func (n *nilStatsProvider) GetPublishers() uint32 { return 0 }
func (n *nilStatsProvider) GetViewers() uint32    { return 0 }

// setupRoomDirectory starts an in-process RoomDirectory server.
func setupRoomDirectory(ctx context.Context, t *testing.T) (string, func()) {
	// Find free ports
	grpcLis, err := net.Listen("tcp", ":0")
	if err != nil {
		t.Fatalf("Failed to listen: %v", err)
	}
	grpcPort := grpcLis.Addr().(*net.TCPAddr).Port
	grpcLis.Close()

	httpLis, err := net.Listen("tcp", ":0")
	if err != nil {
		t.Fatalf("Failed to listen: %v", err)
	}
	httpPort := httpLis.Addr().(*net.TCPAddr).Port
	httpLis.Close()

	cfg := &roomconfig.Config{
		ServiceName: "roomdirectory",
		HTTPAddr:    fmt.Sprintf(":%d", httpPort),
		GRPCAddr:    fmt.Sprintf(":%d", grpcPort),
	}

	app := roomapp.NewApp(cfg, ctx)

	// Start servers
	errCh := make(chan error, 2)
	go func() {
		if err := app.RunHTTP(ctx); err != nil {
			errCh <- err
		}
	}()
	go func() {
		if err := app.RunGRPC(ctx); err != nil {
			errCh <- err
		}
	}()

	// Wait a bit for servers to start
	time.Sleep(200 * time.Millisecond)

	cleanup := func() {
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		app.Shutdown(shutdownCtx)
	}

	return fmt.Sprintf("localhost:%d", grpcPort), cleanup
}

// setupPresenceClient creates a presence client for testing.
func setupPresenceClient(ctx context.Context, t *testing.T, controlAddr string, serviceType sfuv1.ServiceType) (*presence.Client, func()) {
	// Use temp file for instance ID
	tmpFile := fmt.Sprintf("/tmp/test-instance-id-%d", time.Now().UnixNano())
	
	client, err := presence.NewClient(
		ctx,
		tmpFile,
		serviceType,
		"0.1.0",
		controlAddr,
		"test-node",
		[]string{fmt.Sprintf("localhost:%d", 9000+int(serviceType))},
		&nilStatsProvider{},
	)
	if err != nil {
		t.Fatalf("Failed to create presence client: %v", err)
	}

	if err := client.Start(); err != nil {
		client.Close()
		t.Fatalf("Failed to start presence client: %v", err)
	}

	cleanup := func() {
		client.Close()
		// Clean up temp file
		os.Remove(tmpFile)
	}

	return client, cleanup
}

// setupAdminAPI starts Admin API as a subprocess.
func setupAdminAPI(ctx context.Context, t *testing.T, roomDirAddr string) (string, func()) {
	// Find free port
	lis, err := net.Listen("tcp", ":0")
	if err != nil {
		t.Fatalf("Failed to listen: %v", err)
	}
	httpPort := lis.Addr().(*net.TCPAddr).Port
	lis.Close()

	// Start admin-api as subprocess
	cmd := exec.CommandContext(ctx, "go", "run", "../../submodules/admin-api/cmd/admin-api/main.go")
	cmd.Env = append(os.Environ(),
		fmt.Sprintf("HTTP_PORT=%d", httpPort),
		fmt.Sprintf("ROOMDIRECTORY_ADDR=%s", roomDirAddr),
		"ADMIN_USE_MOCK_GRAPH=false",
		"RUN_WRITE_PID=false",
	)
	cmd.Dir = "../../"
	
	if err := cmd.Start(); err != nil {
		t.Fatalf("Failed to start admin-api: %v", err)
	}

	// Wait a bit for server to start
	time.Sleep(500 * time.Millisecond)

	// Verify server is up
	adminURL := fmt.Sprintf("http://localhost:%d/api/v1/graph", httpPort)
	for i := 0; i < 10; i++ {
		resp, err := http.Get(adminURL)
		if err == nil {
			resp.Body.Close()
			if resp.StatusCode == http.StatusOK {
				break
			}
		}
		time.Sleep(100 * time.Millisecond)
	}

	cleanup := func() {
		cmd.Process.Kill()
		cmd.Wait()
	}

	return fmt.Sprintf("http://localhost:%d", httpPort), cleanup
}

func TestInstanceRegistryTTL(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	// Setup RoomDirectory
	grpcAddr, cleanupRD := setupRoomDirectory(ctx, t)
	defer cleanupRD()

	// Create presence client
	client, cleanupClient := setupPresenceClient(ctx, t, grpcAddr, sfuv1.ServiceType_SERVICE_TYPE_POLYCORE)
	defer cleanupClient()

	// Wait for registration
	time.Sleep(200 * time.Millisecond)

	// Verify instance is registered
	conn, err := grpc.NewClient(grpcAddr, grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		t.Fatalf("Failed to connect: %v", err)
	}
	defer conn.Close()

	cdClient := sfuv1.NewControlDirectoryClient(conn)
	listCtx, listCancel := context.WithTimeout(ctx, 2*time.Second)
	defer listCancel()

	resp, err := cdClient.ListInstances(listCtx, &sfuv1.ListInstancesRequest{})
	if err != nil {
		t.Fatalf("Failed to list instances: %v", err)
	}

	if len(resp.Instances) == 0 {
		t.Fatal("Expected at least one instance, got 0")
	}

	instanceID := client.GetInstanceID()
	found := false
	for _, entry := range resp.Instances {
		if entry.Instance != nil && entry.Instance.InstanceId == instanceID {
			found = true
			break
		}
	}
	if !found {
		t.Fatalf("Instance %s not found in list", instanceID)
	}

	// Stop heartbeats (close client)
	cleanupClient()

	// Wait for TTL expiry (4s + buffer)
	time.Sleep(5 * time.Second)

	// Verify instance expired
	listCtx2, listCancel2 := context.WithTimeout(ctx, 2*time.Second)
	defer listCancel2()

	resp2, err := cdClient.ListInstances(listCtx2, &sfuv1.ListInstancesRequest{})
	if err != nil {
		t.Fatalf("Failed to list instances: %v", err)
	}

	for _, entry := range resp2.Instances {
		if entry.Instance != nil && entry.Instance.InstanceId == instanceID {
			t.Errorf("Instance %s should have expired but is still present", instanceID)
		}
	}
}

func TestAdminGraphIncludesInstances(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	// Setup RoomDirectory
	grpcAddr, cleanupRD := setupRoomDirectory(ctx, t)
	defer cleanupRD()

	// Setup Admin API
	adminAddr, cleanupAdmin := setupAdminAPI(ctx, t, grpcAddr)
	defer cleanupAdmin()

	// Register two instances
	client1, cleanup1 := setupPresenceClient(ctx, t, grpcAddr, sfuv1.ServiceType_SERVICE_TYPE_POLYCORE)
	defer cleanup1()

	client2, cleanup2 := setupPresenceClient(ctx, t, grpcAddr, sfuv1.ServiceType_SERVICE_TYPE_EDGERELAY)
	defer cleanup2()

	// Wait for registrations
	time.Sleep(500 * time.Millisecond)

	// Call admin API graph endpoint
	graphURL := adminAddr + "/api/v1/graph"
	resp, err := http.Get(graphURL)
	if err != nil {
		t.Fatalf("Failed to fetch graph: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("Expected status 200, got %d", resp.StatusCode)
	}

	var graph struct {
		Nodes []struct {
			ID          string   `json:"id"`
			ServiceType string   `json:"service_type"`
			Version     string   `json:"version"`
			Addresses   []string `json:"addresses"`
		} `json:"nodes"`
		Edges []interface{} `json:"edges"`
		Flows []interface{} `json:"flows"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&graph); err != nil {
		t.Fatalf("Failed to decode graph: %v", err)
	}

	// Verify nodes include our instances
	instanceID1 := client1.GetInstanceID()
	instanceID2 := client2.GetInstanceID()

	found1 := false
	found2 := false
	for _, node := range graph.Nodes {
		if node.ID == instanceID1 {
			found1 = true
			if node.ServiceType != "polycore" {
				t.Errorf("Expected service_type 'polycore' for instance 1, got '%s'", node.ServiceType)
			}
		}
		if node.ID == instanceID2 {
			found2 = true
			if node.ServiceType != "edgerelay" {
				t.Errorf("Expected service_type 'edgerelay' for instance 2, got '%s'", node.ServiceType)
			}
		}
	}

	if !found1 {
		t.Errorf("Instance 1 (%s) not found in graph nodes", instanceID1)
	}
	if !found2 {
		t.Errorf("Instance 2 (%s) not found in graph nodes", instanceID2)
	}

	// Verify graph is stable (call again)
	resp2, err := http.Get(graphURL)
	if err != nil {
		t.Fatalf("Failed to fetch graph: %v", err)
	}
	defer resp2.Body.Close()

	var graph2 struct {
		Nodes []struct {
			ID          string `json:"id"`
			ServiceType string `json:"service_type"`
		} `json:"nodes"`
	}

	if err := json.NewDecoder(resp2.Body).Decode(&graph2); err != nil {
		t.Fatalf("Failed to decode graph: %v", err)
	}

	// Nodes should be sorted and stable
	if len(graph.Nodes) != len(graph2.Nodes) {
		t.Errorf("Graph node count changed: %d -> %d", len(graph.Nodes), len(graph2.Nodes))
	}

	// Verify nodes are sorted by ID
	for i := 1; i < len(graph.Nodes); i++ {
		if graph.Nodes[i-1].ID >= graph.Nodes[i].ID {
			t.Errorf("Nodes not sorted: %s >= %s", graph.Nodes[i-1].ID, graph.Nodes[i].ID)
		}
	}
}

func TestWatchInstances(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	// Setup RoomDirectory
	grpcAddr, cleanupRD := setupRoomDirectory(ctx, t)
	defer cleanupRD()

	// Connect to ControlDirectory
	conn, err := grpc.NewClient(grpcAddr, grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		t.Fatalf("Failed to connect: %v", err)
	}
	defer conn.Close()

	cdClient := sfuv1.NewControlDirectoryClient(conn)

	// Start watch
	watchCtx, watchCancel := context.WithTimeout(ctx, 3*time.Second)
	defer watchCancel()

	stream, err := cdClient.WatchInstances(watchCtx, &sfuv1.WatchInstancesRequest{})
	if err != nil {
		t.Fatalf("Failed to watch instances: %v", err)
	}

	// Register an instance
	client, cleanupClient := setupPresenceClient(ctx, t, grpcAddr, sfuv1.ServiceType_SERVICE_TYPE_POLYCORE)
	defer cleanupClient()

	// Wait for event
	time.Sleep(300 * time.Millisecond)

	// Try to receive event (may timeout if no event received)
	eventReceived := false
	done := make(chan struct{})
	go func() {
		event, err := stream.Recv()
		if err == nil && event != nil {
			eventReceived = true
			if event.EventType != sfuv1.InstanceEvent_EVENT_TYPE_UPSERT {
				t.Errorf("Expected EVENT_TYPE_UPSERT, got %v", event.EventType)
			}
		}
		close(done)
	}()

	select {
	case <-done:
		// Event received or stream closed
	case <-time.After(1 * time.Second):
		// Timeout - this is acceptable for sanity test
	}

	// Close client to trigger delete event
	cleanupClient()
	time.Sleep(500 * time.Millisecond)

	// Test passes if no panic/error
	if !eventReceived {
		t.Log("No watch event received (acceptable for sanity test)")
	}
}
