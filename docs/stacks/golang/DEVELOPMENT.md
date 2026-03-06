# Go Development Guide

## Initial Setup

```bash
# 1. Clone with submodules
git clone <repo-url>
git submodule update --init --recursive

# 2. Configure environment
cp .env.example .env
# Edit .env: set ROOM_ID, GITHUB_TOKEN

# 3. Configure git auth for submodules
source <(grep GITHUB_TOKEN .env | sed 's/^/export /')
git config --global url."https://${GITHUB_TOKEN}@github.com/".insteadOf "https://github.com/"

# 4. Build
make build-all
```

## Running Services

### Option A: Docker Compose (recommended for full stack)

```bash
make dev-up        # Start all services, wait for readiness
make dev-logs      # Tail logs
make smoke         # Validate health endpoints
make dev-down      # Stop all
make dev-reload    # Rebuild + force restart
```

### Option B: Local Processes

```bash
make run-dev       # All services via hack/run-dev.sh (Ctrl+C to stop)
make run-edgegate  # Single service
```

### Option C: Hot Reload (air)

```bash
make dev-edgegate  # Single service with hot reload
# Template: hack/air.toml.template
```

## Port Map

| Service | HTTP | gRPC | Notes |
|---------|------|------|-------|
| edgegate | 8080 | - | WebRTC signaling |
| polycore | 8081 | 9092 | Room owner |
| edgerelay | 8082 | 9091 | UDP 51000-51100 |
| edgepop | 8083 | - | Viewer WebRTC |
| streamcaster | 8084 | - | RTMP |
| roomdirectory | 8085 | 9090 | Lease arbiter |
| admin-api | 8090 | - | REST API |

## Test Clients

### WebRTC Test Client (hack)

```bash
make webrtc-test-install    # Install deps (pnpm/npm)
make webrtc-test-dev        # Dev server on :5173
make webrtc-test-clean      # Clean node_modules/dist
```

### Admin UI

```bash
make run-admin-ui           # Dev server (npm)
make kill-admin-ui          # Kill vite process
```

### CLI Tool

```bash
cd cmd/coralie-sfu-cli
go run . keygen             # Generate Ed25519 keypair
go run . auth nonce         # Request nonce
go run . auth token         # Exchange for JWT
```

## Environment Variables

Key variables (see `.env.example` for full list):

| Variable | Required | Default | Purpose |
|----------|----------|---------|---------|
| `ROOM_ID` | Yes (polycore) | `room-1` | Room to own |
| `GITHUB_TOKEN` | Yes | - | Submodule access |
| `LOG_LEVEL` | No | `info` | debug/info/warn/error |
| `DEV_MODE` | No | `0` | Enable dev mode |
| `DOCKER_REGISTRY` | No | `reg.r.lastbot.com` | Image registry |

## Debugging

- All services log structured JSON via Zap
- Set `LOG_LEVEL=debug` for verbose output
- Health: `curl http://localhost:<port>/healthz`
- Metrics: `curl http://localhost:<port>/metrics`
- PID files: `.run/<service>.pid` (when `RUN_WRITE_PID=1`)
