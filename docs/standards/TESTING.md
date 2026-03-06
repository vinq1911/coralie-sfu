# Testing Standards

## Test Levels

| Level | Location | Runner | Scope |
|-------|----------|--------|-------|
| Unit | `submodules/<svc>/*_test.go` | `go test ./...` | Single package |
| Integration | `hack/integration/` | `go test ./...` | Multi-service (gRPC, HTTP) |
| Smoke | `scripts/dev/smoke.sh` | `make smoke` | Health endpoints after `dev-up` |
| WebRTC E2E | `hack/webrtc-test/` | Browser-based | Full signaling + media path |

## Commands

```bash
# Unit tests - single service
cd submodules/edgegate && go test ./...

# Unit tests - all services
make test

# Integration tests (requires services running)
cd hack/integration && go test -v -count=1 ./...

# Smoke tests (validates health after docker-compose up)
make smoke
```

## Test Conventions

- Use `testing.T` standard library; no external test frameworks
- Use random free ports: `net.Listen("tcp", ":0")`
- Use short timeouts (2-5s) to prevent hanging tests
- Clean up all resources: cancel contexts, close listeners, stop goroutines
- Tests must be reliable and deterministic
- Integration tests use real gRPC connections, not mocks
- File naming: `*_test.go` in same package

## Coverage

- No mandatory coverage threshold currently enforced
- Coverage files: `*.cover`, `*.coverprofile` (gitignored)
