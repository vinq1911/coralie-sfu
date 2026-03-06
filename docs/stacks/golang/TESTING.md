# Go Testing Guide

## Quick Reference

```bash
make test                                          # All services
cd submodules/<svc> && go test ./...               # Single service
cd submodules/<svc> && go test -v -run TestFoo     # Single test
cd submodules/<svc> && go test -race ./...         # Race detection
cd hack/integration && go test -v -count=1 ./...   # Integration
make smoke                                         # Smoke (requires dev-up)
```

## Test Structure

### Unit Tests

Located in each submodule alongside source code:

```
submodules/<service>/
  internal/
    room/
      manager.go
      manager_test.go    # Tests for this package
```

Conventions:
- Same package as code under test
- Use `testing.T` (no external frameworks)
- Random free ports: `net.Listen("tcp", ":0")`
- Short timeouts (2-5s)
- Clean up: cancel contexts, close listeners

### Integration Tests

Located in `hack/integration/`:

```
hack/integration/
  admin_test.go     # Admin API + presence + registry tests
  go.mod            # Separate module (imports service internals)
```

These tests:
- Spin up real gRPC servers on random ports
- Test cross-service interactions
- Validate instance registry, presence, admin graph
- Require `go test -count=1` (no caching)

### Smoke Tests

Script: `scripts/dev/smoke.sh`

```bash
make dev-up    # Start full stack
make smoke     # Hit /healthz on all services
```

### WebRTC E2E Tests

Browser-based test client in `hack/webrtc-test/`:
- Vite + TypeScript
- Tests: signaling, SDP exchange, media tracks
- Run: `make webrtc-test-dev`

## Test Patterns

### gRPC Test Server

```go
lis, _ := net.Listen("tcp", ":0")
srv := grpc.NewServer()
sfuv1.RegisterRoomServiceServer(srv, myImpl)
go srv.Serve(lis)
defer srv.Stop()
// Connect client to lis.Addr().String()
```

### HTTP Test Server

```go
srv := httptest.NewServer(handler)
defer srv.Close()
resp, _ := http.Get(srv.URL + "/healthz")
```

### Context with Timeout

```go
ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
defer cancel()
```
