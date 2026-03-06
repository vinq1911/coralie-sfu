# Go Policies

## Version

- Go 1.25+ required
- Dockerfile base: `golang:1.25`

## Module Structure

Each service is a separate Go module under `submodules/<service>/`:

```
submodules/<service>/
  cmd/<service>/main.go    # Entry point
  internal/                # Private packages
  go.mod                   # Module definition
  go.sum                   # Dependency checksums
  Makefile                 # Service-level targets
  Dockerfile               # Multi-stage build
```

Shared proto module: `docs/protocol/proto/gen` (referenced via `replace` directive)

## Build Commands

```bash
# Build single service
make build-<service>
# e.g., make build-edgegate

# Build all services
make build-all

# Build inside submodule
cd submodules/<service> && go build -o bin/<service> ./cmd/<service>

# Docker build
make docker-build-<service>

# Docker push
make docker-push-<service>
```

## Run Commands

```bash
# Docker-compose full stack
make dev-up          # Start all
make dev-down        # Stop all
make dev-logs        # Tail logs
make dev-reload      # Rebuild + restart

# Local process (all services)
make run-dev

# Single service
make run-<service>

# Hot reload (requires air)
make dev-<service>
```

## Test Commands

```bash
# All services
make test

# Single service
cd submodules/<service> && go test ./...

# Integration tests
cd hack/integration && go test -v -count=1 ./...

# Smoke tests
make smoke
```

## Format Commands

```bash
# All services
make fmt

# Single service
cd submodules/<service> && go fmt ./...
```

## Code Generation

```bash
# Proto generation
make gen
# Or: ./hack/gen-proto.sh
```

## Conventions

| Convention | Rule |
|-----------|------|
| Logging | `go.uber.org/zap` structured logging |
| Errors | Wrap with context; return `error`, don't panic |
| Context | All gRPC/HTTP handlers take `context.Context` |
| Concurrency | Use `context.Done()` for goroutine lifecycle |
| Config | Environment variables, parsed in `internal/config` |
| Health | Every service exposes `/healthz` on HTTP port |
| Metrics | Every service exposes `/metrics` on HTTP port |
| PID files | Written to `.run/<service>.pid` when `RUN_WRITE_PID=1` |

## Binary Output

- Local: `submodules/<service>/bin/<service>`
- Docker: `/app/<service>` in distroless container

## Linting

- `go fmt ./...` enforced
- `go vet ./...` recommended
- No golangci-lint configuration currently; use stdlib tooling

## Kill/Cleanup

```bash
# Kill single service
make kill-<service>

# Kill all
make kill-all

# Clean build artifacts
make clean
```
