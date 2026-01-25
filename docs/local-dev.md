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

### 1. Clone Repository

```bash
# Clone the workdir
git clone <workdir-repo-url> coralie-sfu-workdir
cd coralie-sfu-workdir
```

### 2. Configure Git Authentication for Submodules

**Important**: All submodules use HTTPS URLs and require a GitHub Personal Access Token (PAT) for authentication. This is required because the submodules are private repositories.

#### Create a GitHub PAT

1. Go to GitHub Settings → Developer settings → Personal access tokens → Tokens (classic)
2. Generate a new token with `repo` scope (full control of private repositories)
3. Copy the token (you won't be able to see it again)

#### Configure Git to Use PAT

Add the token to your `.env` file:

```bash
# Create .env from template
cp .env.example .env

# Add your GitHub PAT
echo "GITHUB_TOKEN=your_pat_token_here" >> .env
```

Then configure git to use the token automatically:

```bash
# Load token from .env
source <(grep GITHUB_TOKEN .env | sed 's/^/export /')

# Configure git to automatically inject token for HTTPS GitHub URLs
# This rewrites https://github.com/ to https://TOKEN@github.com/ automatically
git config --global url."https://${GITHUB_TOKEN}@github.com/".insteadOf "https://github.com/"

# Store credentials securely (optional, but recommended)
git config --global credential.helper store
echo "https://${GITHUB_TOKEN}@github.com" > ~/.git-credentials
chmod 600 ~/.git-credentials
```

**How it works**: Git will automatically rewrite any `https://github.com/...` URL to include your token, so you don't need to embed the token in `.gitmodules` or submodule remotes. The token is stored securely and injected automatically during git operations.

**Verification**: Test that authentication works:

```bash
# This should work without prompting for credentials
git ls-remote https://github.com/vinq1911/coralie-sfu-edgegate.git HEAD
```

### 3. Initialize Submodules

```bash
# Initialize all submodules
git submodule update --init --recursive

# Or use the make target (prints commands)
make submodules-init
```

**Note**: If you see authentication errors, verify:
- `GITHUB_TOKEN` is set in `.env`
- Git URL rewriting is configured (see step 2)
- The PAT has `repo` scope

### 4. Configure Environment

```bash
# Edit .env with your local settings
# Key variables are already documented in .env.example
```

Key environment variables:
- `GITHUB_TOKEN`: GitHub Personal Access Token (required for submodules)
- `DOCKER_REGISTRY`: Docker registry (default: `reg.r.lastbot.com`)
- `DOCKER_TAG`: Image tag (default: `0.1.0`)
- Service ports: `EDGEGATE_HTTP_PORT`, `POLYCORE_HTTP_PORT`, etc.
- `DEV_MODE`: Set to `1` for development mode
- `LOG_LEVEL`: `debug`, `info`, `warn`, `error`
- `ROOM_ID`: Required for PolyCore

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
make dev-up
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
   make dev-up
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

## WebRTC Test Client

The `hack/webrtc-test` directory contains a Vite-based test client for WebRTC functionality. It is designed to be ported into the Admin UI later but is available as a standalone development tool.

**Important**: EdgeGate requires **H.264-only for video** (audio uses Opus). If your browser cannot provide H.264 video, EdgeGate will reject the video track but audio will still work.

### Prerequisites

- Node.js 18+
- pnpm (preferred) or npm

### Running the WebRTC Test Client

Install dependencies:

```bash
make webrtc-test-install
```

Start the dev server (default port 5173):

```bash
make webrtc-test-dev
```

Override the port if needed:

```bash
make webrtc-test-dev HACK_WEBRTC_PORT=5174
```

### Building and Previewing

Build production bundle:

```bash
make webrtc-test-build
```

Preview the built bundle:

```bash
make webrtc-test-preview
```

### Cleaning Up

Remove artifacts (node_modules, dist):

```bash
make webrtc-test-clean
```

Or clean all artifacts including services:

```bash
make clean
```

## Testing Allocator Model

To test the allocator model (RoomService allocates PolyCore, EnsureRoom handshake):

### 1. Start Redis

```bash
# Start Redis in Docker
docker run -d --name redis-test -p 6379:6379 redis:7-alpine

# Or use docker-compose (if added to docker-compose.yaml)
docker-compose up -d redis
```

### 2. Start RoomService with Redis

```bash
cd submodules/roomdirectory
ROOMDIRECTORY_REDIS_ADDR=localhost:6379 \
ROOMDIRECTORY_REDIS_DB=0 \
ROOM_LEASE_TTL_MS=4000 \
PRESENCE_TTL_MS=6000 \
make run
```

### 3. Start PolyCore with Redis

```bash
cd submodules/polycore
POLYCORE_REDIS_ADDR=localhost:6379 \
POLYCORE_REDIS_DB=0 \
POLYCORE_GRPC_PUBLIC_ADDR=localhost:9092 \
POLYCORE_ROOMS_SOFT_CAPACITY=8 \
POLYCORE_ROOMS_HARD_CAPACITY=12 \
make run
```

### 4. Test AllocatePolyCore

```bash
# Use grpcurl or similar tool
grpcurl -plaintext localhost:9090 coralie.sfu.v1.RoomDirectory/AllocatePolyCore <<EOF
{
  "room_id": "test-room-1"
}
EOF
```

Expected response:
```json
{
  "room_id": "test-room-1",
  "epoch": 1,
  "polycore_instance_id": "...",
  "polycore_grpc_addr": "localhost:9092",
  "lease_ttl_ms": 4000,
  "expires_at_unix_ms": ...
}
```

### 5. Verify Presence in Redis

```bash
# Check PolyCore presence
redis-cli HGETALL "presence:polycore:<instance_id>"

# Should show:
# - instance_id
# - grpc_addr
# - rooms_active
# - capacity_used_ratio
# - overloaded
# - updated_at_unix_ms
```

### 6. Test EnsureRoom

```bash
# Call PolyCore EnsureRoom
grpcurl -plaintext localhost:9092 coralie.sfu.v1.ProgramSource/EnsureRoom <<EOF
{
  "room_id": "test-room-1",
  "epoch": 1
}
EOF
```

Expected response:
```json
{
  "ok": true,
  "room_epoch": 1
}
```

### 7. Test EdgeGate Handshake

```bash
# Start EdgeGate with RoomService configured
cd submodules/edgegate
ROOMDIRECTORY_ADDR=localhost:9090 \
make run

# EdgeGate will automatically call RoomService and EnsureRoom when participant joins
```

**Note**: Use separate Redis DB for testing (e.g., DB 1) to avoid conflicts with production data.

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

### Submodule Authentication Errors

If you see authentication errors when cloning/updating submodules:

1. **Verify GITHUB_TOKEN is set**:
   ```bash
   grep GITHUB_TOKEN .env
   ```

2. **Verify git URL rewriting is configured**:
   ```bash
   git config --global --get-regexp "url.*github.com"
   ```
   Should show: `url.https://TOKEN@github.com/.insteadof https://github.com/`

3. **Reconfigure if needed**:
   ```bash
   source <(grep GITHUB_TOKEN .env | sed 's/^/export /')
   git config --global url."https://${GITHUB_TOKEN}@github.com/".insteadOf "https://github.com/"
   ```

4. **Test authentication**:
   ```bash
   git ls-remote https://github.com/vinq1911/coralie-sfu-edgegate.git HEAD
   ```

5. **If still failing**, check that:
   - The PAT has `repo` scope (full control of private repositories)
   - The token hasn't expired
   - You have access to the `vinq1911` organization repositories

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
