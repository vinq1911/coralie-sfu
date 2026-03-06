# Generic Policies

## Project Structure

```
coralie-sfu-workdir/
  submodules/           # Git submodules (independent service repos)
    edgegate/           # Publisher ingest, WebRTC termination
    polycore/           # Room owner, compositing, mixing
    edgerelay/          # RTP/RTCP replication backbone
    edgepop/            # Viewer WebRTC termination
    streamcaster/       # RTMP output
    roomdirectory/      # Epoch/lease arbiter (gRPC)
    admin-api/          # Admin REST API
    admin-ui/           # Admin frontend (React/Vite)
  cmd/                  # CLI tools
    coralie-sfu-cli/    # Auth testing CLI
  deploy/k8s/           # Kustomize configs (base + overlays)
  hack/                 # Dev scripts, integration tests, test clients
  docs/                 # Documentation
  scripts/dev/          # Docker-compose orchestration
```

## Version Control

- Each service is an independent Git submodule
- Workdir repo orchestrates all services
- Submodules use HTTPS URLs + `GITHUB_TOKEN` for auth
- Semver tags (`vX.Y.Z`) for production releases
- `VERSION` file tracks current version

## Environment

- `.env.example` is the canonical config template
- `.env` is gitignored; never commit secrets
- All services share common env vars: `LOG_LEVEL`, `DEV_MODE`, `VERSION`
- Service-specific ports: `<SERVICE>_HTTP_PORT`, `<SERVICE>_GRPC_PORT`

## Docker

- Registry: `reg.r.lastbot.com` (configurable via `DOCKER_REGISTRY`)
- Image naming: `coralie-sfu-<service>:<version>`
- Base image: `gcr.io/distroless/base-debian12:nonroot`
- Build: multi-stage, `CGO_ENABLED=0`

## Deployment

| Environment | Trigger | Image Tag |
|-------------|---------|-----------|
| Dev | `make dev-up` | Local build |
| Staging | Push to main | `latest`, `main-<sha>` |
| Production | Git tag `v*.*.*` | `vX.Y.Z` |

## Communication Protocols

| Protocol | Used Between |
|----------|-------------|
| gRPC | Service-to-service control plane |
| WebRTC | EdgeGate/EdgePop to clients |
| UDP RTP/RTCP | EdgeRelay backbone |
| HTTP REST | Admin API, health checks |
| WebSocket | Signaling (EdgeGate) |
| RTMP | StreamCaster output |
