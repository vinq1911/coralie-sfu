# Local Development Guide

**Purpose**: Describes how to develop and test the Coralie SFU system locally using docker-compose and Make targets.

**Scope**: Covers development workflow, debugging, and local testing procedures.

**If you are an AI agent**: Keep this document updated when docker-compose.yaml, Makefile, or service configurations change.

## Prerequisites

- Go 1.25+
- Docker and docker-compose
- Make
- Git (for submodules)
- `air` (optional, for hot reload - install with `go install github.com/air-verse/air@latest`)

## Initial Setup

### 1. Clone and Initialize Submodules

```bash
# Clone the workdir
git clone <workdir-repo-url> coralie-sfu-workdir
cd coralie-sfu-workdir

# Initialize submodules (see make submodules-init for commands)
make submodules-init
# Copy and run the printed git submodule add commands
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your local settings
```

Key environment variables:
- `DOCKER_REGISTRY`: Docker registry (default: `reg.r.lastbot.com`)
- `DOCKER_TAG`: Image tag (default: `0.1.0`)
- Service ports: `EDGEGATE_HTTP_PORT`, `POLYCORE_HTTP_PORT`, etc.
- `DEV_MODE`: Set to `1` for development mode
- `LOG_LEVEL`: `debug`, `info`, `warn`, `error`

### 3. Build Services

```bash
# Build all services
make build-all

# Or build individual service
make build-edgegate
```

## Running Services

### Docker Compose (Recommended)

Start all services:

```bash
make run-all
# Or: docker-compose up -d
```

View logs:

```bash
docker-compose logs -f <service-name>
# Or all services: docker-compose logs -f
```

Stop services:

```bash
docker-compose down
```

### Individual Service (Local Binary)

Run a service locally (outside Docker):

```bash
# Set environment variables
export HTTP_PORT=8080
export DEV_MODE=1
export LOG_LEVEL=debug

# Run service
make run-edgegate
# Or: cd submodules/edgegate && make run
```

Kill a running service:

```bash
make kill-edgegate
# Or: cd submodules/edgegate && make kill
```

### Hot Reload (air)

For faster development iteration, use `air` for automatic rebuild and restart on file changes.

**Installation:**

```bash
go install github.com/air-verse/air@latest
```

**Usage:**

Run a single service with hot reload:

```bash
# From workdir root
make dev-edgepop

# Or from service directory
cd submodules/edgepop
make dev
```

**What happens:**

1. `air` watches for changes to `*.go`, `go.mod`, and `go.sum` files
2. On file change, it automatically:
   - Rebuilds the service binary using `go build`
   - Stops the running process
   - Starts the new binary
3. Press `Ctrl+C` to stop `air` cleanly

**Running multiple services:**

Use `make dev-all` to see instructions for running all services in dev mode:

```bash
make dev-all
```

This will print options for using tmux or separate terminals. For example, with tmux:

```bash
tmux new-session -d -s coralie-sfu
tmux new-window -t coralie-sfu -n roomdirectory 'make dev-roomdirectory'
tmux new-window -t coralie-sfu -n polycore 'make dev-polycore'
tmux attach -t coralie-sfu
```

**Note:** Hot reload is for development only. Use `make run-<svc>` or `docker-compose` for production-like testing.

## Development Workflow

### 1. Make Changes

Edit code in `submodules/<service>/`:

```bash
cd submodules/edgegate
# Edit files...
```

### 2. Rebuild and Test

```bash
# Rebuild
make build

# Run locally
make run

# Or rebuild Docker image
cd ../..  # Back to workdir root
make docker-build-edgegate
docker-compose up -d edgegate
```

### 3. Test HTTP Endpoints

```bash
# Health check
curl http://localhost:8080/healthz

# Metrics
curl http://localhost:8080/metrics
```

### 4. Test gRPC (RoomDirectory, EdgeRelay)

```bash
# Using grpcurl (if installed)
grpcurl -plaintext localhost:9090 list
grpcurl -plaintext localhost:9090 coralie.sfu.v1.RoomDirectory.GetRoomInfo
```

## Debugging

### Enable Debug Logging

Set in `.env` or environment:

```bash
export LOG_LEVEL=debug
export DEV_MODE=1
```

### View Service Logs

Docker Compose:

```bash
docker-compose logs -f edgegate
```

Local binary:

```bash
# Logs go to stdout/stderr
make run-edgegate
```

### Attach Debugger

For local binary:

1. Build with debug symbols:
   ```bash
   cd submodules/edgegate
   go build -gcflags="all=-N -l" -o bin/edgegate cmd/edgegate/main.go
   ```

2. Run with Delve:
   ```bash
   dlv exec bin/edgegate -- --http-port=8080
   ```

## Testing

### Run Tests

```bash
# All services
make test

# Single service
cd submodules/edgegate
make test
```

### Integration Testing

1. Start all services:
   ```bash
   make run-all
   ```

2. Run integration tests (if available):
   ```bash
   # TBD: Add integration test suite
   ```

## Code Generation

Generate proto code:

```bash
make gen
# Or manually:
./hack/gen-proto.sh
```

## Common Issues

### Port Conflicts

If a port is already in use:

1. Check what's using it:
   ```bash
   lsof -i :8080
   ```

2. Change port in `.env`:
   ```bash
   EDGEGATE_HTTP_PORT=8086
   ```

### Submodule Not Found

If `make build-<svc>` fails with "submodule not found":

1. Check submodule status:
   ```bash
   git submodule status
   ```

2. Initialize if needed:
   ```bash
   git submodule update --init --recursive
   ```

### Docker Build Fails

1. Check Docker is running:
   ```bash
   docker ps
   ```

2. Check Dockerfile syntax:
   ```bash
   docker build -t test ./submodules/edgegate
   ```

## Next Steps

- See `docs/architecture.md` for system overview
- See `docs/protocol/SPEC.md` for protocol details
- See `docs/kubernetes-deploy.md` for production deployment
