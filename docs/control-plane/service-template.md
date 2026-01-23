# Service Template

**Purpose**: Template describing required structure, packages, and files for new Coralie SFU services.

**Scope**: Folder structure, required packages, Makefile targets, environment variables, and compliance requirements.

**If you are an AI agent**: When creating a new service, follow this template exactly. Do not skip required components. All services must comply with control/presence requirements.

## Folder Structure

```
submodules/<service-name>/
├── cmd/
│   └── <service-name>/
│       └── main.go              # Entry point
├── internal/
│   ├── app/
│   │   ├── app.go               # Application lifecycle
│   │   └── config.go            # Configuration loading
│   ├── control/
│   │   └── server.go            # ControlService gRPC implementation
│   ├── presence/
│   │   └── client.go            # Presence client (or reuse from polycore)
│   ├── grpc/
│   │   └── server.go            # Service-specific gRPC server
│   ├── http/
│   │   └── handler.go           # HTTP handlers (healthz, readyz, metrics)
│   └── <service-specific>/
│       └── ...                  # Service-specific logic
├── go.mod                       # Go module
├── Makefile                     # Build, run, dev, kill targets
├── README.md                    # Service documentation
└── .gitignore                   # Build artifacts, .run/, bin/
```

## Required Packages

### `internal/app/app.go`

**Purpose**: Application lifecycle management.

**Required**:
- `NewApp(cfg *Config, ctx context.Context) *App`
- `RunHTTP(ctx context.Context) error`
- `RunGRPC(ctx context.Context) error` (if gRPC server exists)
- `Shutdown(ctx context.Context) error`
- Integrates presence client, ControlService, HTTP handlers

### `internal/app/config.go`

**Purpose**: Configuration loading from environment variables.

**Required fields**:
- `ServiceName string`
- `HTTPAddr string`
- `GRPCAddr string` (if applicable)
- `ControlAddr string` (or `RoomDirectoryAddr`)
- `InstanceNodeID string` (optional)
- `InstanceAddrs []string` (optional)
- `Version string`

### `internal/control/server.go`

**Purpose**: ControlService gRPC implementation.

**Required RPCs**:
- `GetInfo`
- `GetStats`
- `SetLogLevel`
- `Drain`
- `Resume`
- `WatchStatus` (optional)

### `internal/presence/client.go`

**Purpose**: Presence client for ControlDirectory registration and heartbeating.

**Options**:
- Reuse `github.com/coralie-sfu/coralie-sfu-polycore/internal/presence` package
- Or implement similar client following same pattern

**Required**:
- `NewClient(...) (*Client, error)`
- `Start() error`
- `Close() error`
- `GetInstanceID() string`

### `internal/http/handler.go`

**Purpose**: HTTP handlers for health, readiness, and metrics.

**Required endpoints**:
- `GET /healthz`: Always 200 if process alive
- `GET /readyz`: 200 only if dependencies reachable
- `GET /metrics`: Prometheus metrics or stub

## Required Makefile Targets

```makefile
.PHONY: run dev kill build test

run: ## Start the service
	@go run cmd/<service-name>/main.go

dev: ## Start with hot reload (if air configured)
	@air

kill: ## Terminate the service
	@kill -9 $$(cat .run/<service-name>.pid 2>/dev/null) 2>/dev/null || pkill -f '<service-name>' || true

build: ## Build the service
	@go build -o bin/<service-name> cmd/<service-name>/main.go

test: ## Run tests
	@go test ./...
```

## Required Environment Variables

```bash
# Service addresses
HTTP_PORT=:8080
GRPC_PORT=:9090

# ControlDirectory
CONTROL_ADDR=localhost:9090
# or
ROOMDIRECTORY_ADDR=localhost:9090

# Instance identity (optional)
INSTANCE_NODE_ID=node-1
INSTANCE_ADVERTISED_ADDRS=localhost:8080,localhost:9090

# Version (from build or env)
VERSION=0.1.0

# Logging
LOG_LEVEL=info

# PID file
RUN_WRITE_PID=true
```

## Required go.mod Dependencies

```go
require (
    github.com/coralie-sfu/coralie-sfu-workdir/docs/protocol/proto/gen v0.0.0-00010101000000-000000000000
    google.golang.org/grpc v1.78.0
)

replace github.com/coralie-sfu/coralie-sfu-workdir/docs/protocol/proto/gen => ../../docs/protocol/proto/gen
```

## Required README.md Sections

1. **Status**: Current implementation status
2. **Features**: Key features
3. **ControlService**: gRPC endpoints
4. **HTTP Endpoints**: healthz, readyz, metrics
5. **Presence/heartbeat**: ControlDirectory registration
6. **Configuration**: Environment variables
7. **Development**: How to run locally

## Compliance Checklist

Before merging, ensure:

- [ ] All required packages exist
- [ ] ControlService implemented
- [ ] HTTP endpoints implemented
- [ ] Presence client integrated
- [ ] Make targets work
- [ ] Configuration documented
- [ ] README updated
- [ ] Tests added (at least unit tests for ControlService)

## Example: Minimal Service

See existing services for reference:
- `submodules/polycore` - Full example with presence, ControlService (to be added)
- `submodules/roomdirectory` - ControlDirectory implementation
- `submodules/admin-api` - HTTP-only service example

## Related Documentation

- **[Service Compliance Checklist](./service-compliance-checklist.md)** - PR review checklist
- **[Control Plane README](./README.md)** - Control plane architecture
- **[Control Plane Architecture](../control-plane.md)** - Instance registry details
