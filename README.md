<div align="center">

![Coralie SFU Logo](assets/coralie-sfu-logo.png)

# Coralie SFU Workdir

</div>

**Purpose**: Monorepo-style work directory for the Coralie SFU (Selective Forwarding Unit) system. Contains multiple independent service repositories as Git submodules, plus shared documentation, deployment configs, and orchestration tooling.

**Scope**: This workdir coordinates six core services: EdgeGate, PolyCore, EdgeRelay, EdgePop, StreamCaster, and RoomDirectory. Each service is maintained as an independent Git submodule under `submodules/`.

**If you are an AI agent**: When modifying services, ensure changes are made in the appropriate submodule directory. Update root documentation if ports, protocols, or architecture change. Keep `.env.example` and `docker-compose.yaml` in sync with service configurations.

## Quick Start

### Prerequisites

- Go 1.25+
- Docker and docker-compose
- Make
- kubectl (for Kubernetes deployments)
- Kustomize (for Kubernetes deployments)

### Initial Setup

1. **Configure Git Authentication for Submodules**:
   
   All submodules use HTTPS URLs and require a GitHub Personal Access Token (PAT) for authentication. Configure git to use your PAT:
   
   ```bash
   # Load GITHUB_TOKEN from .env (create .env from .env.example first)
   source <(grep GITHUB_TOKEN .env | sed 's/^/export /')
   
   # Configure git to automatically inject token for HTTPS GitHub URLs
   git config --global url."https://${GITHUB_TOKEN}@github.com/".insteadOf "https://github.com/"
   
   # Store credentials securely
   git config --global credential.helper store
   echo "https://${GITHUB_TOKEN}@github.com" > ~/.git-credentials
   chmod 600 ~/.git-credentials
   ```
   
   **Note**: The `GITHUB_TOKEN` must be set in your `.env` file. See `docs/local-dev.md` for detailed setup instructions.

2. **Initialize submodules** (after cloning):
   ```bash
   make submodules-init
   # Copy and run the printed git submodule add commands
   # Or simply:
   git submodule update --init --recursive
   ```

3. **Configure environment**:
   ```bash
   cp .env.example .env
   # Edit .env with your settings
   # Note: ROOM_ID is REQUIRED for PolyCore
   # Note: GITHUB_TOKEN is REQUIRED for submodule access
   ```

3. **Build all services**:
   ```bash
   make build-all
   ```

4. **Run locally**:
   ```bash
   # Option A: Docker Compose (all services in containers)
   make dev-up
   
   # Option B: Local processes (easier for development)
   make run-dev
   # Press Ctrl+C to stop all services
   
   # Or run individual services: make run-edgegate
   ```

### Make Targets

- `make help` - Show all available targets
- `make build-<svc>` - Build a specific service (e.g., `make build-edgegate`)
- `make build-all` - Build all services
- `make run-<svc>` - Run a service locally
- `make dev-up` - Start all services via docker-compose and wait for readiness
- `make dev-reload` - Rebuild and restart all docker-compose services with latest images
- `make docker-build-<svc>` - Build Docker image for a service
- `make docker-push-<svc>` - Push Docker image to registry
- `make kill-<svc>` - Kill a running local service instance
- `make kill-all` - Kill all running services
- `make k8s-apply-<svc>` - Apply service to Kubernetes (base)
- `make k8s-dev-apply-<svc>` - Apply service to Kubernetes (dev overlay)
- `make fmt` - Format all Go code
- `make test` - Run tests for all services
- `make gen` - Generate code (proto, etc.)

## Control Plane

All Coralie SFU services must comply with control/presence requirements:

- **[Control Plane README](docs/control-plane/README.md)** - Control plane architecture and service compliance requirements
- **[Service Compliance Checklist](docs/control-plane/service-compliance-checklist.md)** - PR review checklist
- **[Service Template](docs/control-plane/service-template.md)** - Template for new services

## Services

### EdgeGate
Publisher ingest / interactive terminator. Handles WebRTC/SRTP termination.

- HTTP: `:8080` (default)
- Port: `EDGEGATE_HTTP_PORT`

### PolyCore
Room owner; composite program source; active speaker; mixing/compositing.

- HTTP: `:8081` (default)
- Port: `POLYCORE_HTTP_PORT`

### EdgeRelay
Program feed replication backbone (RTP/RTCP over UDP).

- HTTP: `:8082` (default)
- gRPC: `:9091` (default)
- Ports: `EDGERELAY_HTTP_PORT`, `EDGERELAY_GRPC_PORT`

### EdgePop
Viewer edge terminator. WebRTC to viewers; pulls program feed via EdgeRelay.

- HTTP: `:8083` (default)
- Port: `EDGEPOP_HTTP_PORT`

### StreamCaster
RTMP edge. Receives H.264 program; pushes RTMP.

- HTTP: `:8084` (default)
- Port: `STREAMCASTER_HTTP_PORT`

### RoomDirectory
Epoch/owner lease arbiter (gRPC).

- HTTP: `:8085` (default)
- gRPC: `:9090` (default)
- Ports: `ROOMDIRECTORY_HTTP_PORT`, `ROOMDIRECTORY_GRPC_PORT`

## Image Naming Convention

All Docker images follow this pattern:
- Repository: `$(DOCKER_REGISTRY)/coralie-sfu-<service>`
- Tag: `$(DOCKER_TAG)` (defaults to `$(VERSION)`)
- Example: `reg.r.lastbot.com/coralie-sfu-edgepop:0.1.0`

See `docs/versioning.md` for details.

## Documentation

- [Architecture](docs/architecture.md) - System overview and component interactions
- [Protocol Specification](docs/protocol/SPEC.md) - ProgramKey/epoch/rungs, UDP backbone, keyframe flow
- [Local Development](docs/local-dev.md) - Development workflow with docker-compose and **Git submodule authentication setup**
- [Kubernetes Deployment](docs/kubernetes-deploy.md) - Kustomize-based deployment guide
- [Observability](docs/observability.md) - Health checks, metrics, and monitoring
- [Security](docs/security.md) - Network boundaries and security considerations
- [Glossary](docs/glossary.md) - Terminology reference
- [Dependencies](docs/dependencies.md) - Why Pion, libsoxr plans, etc.
- [Brand Kit](docs/brand/README.md) - Brand guidelines, design tokens, UI kit, and mascot variants
- [Review Checklist](docs/review-checklist.md) - PR review checklist for architectural compliance
- [System Invariants](docs/invariants.md) - Documented invariants for future enforcement

## Git Submodules and Authentication

All service repositories are managed as Git submodules using HTTPS URLs. **A GitHub Personal Access Token (PAT) is required** for authentication when cloning or updating submodules.

**Quick Setup**:
1. Create a GitHub PAT with `repo` scope
2. Add `GITHUB_TOKEN=your_token` to `.env`
3. Configure git: `git config --global url."https://${GITHUB_TOKEN}@github.com/".insteadOf "https://github.com/"`

See [Local Development Guide](docs/local-dev.md#2-configure-git-authentication-for-submodules) for detailed instructions.

**Contributing**: See [`.github/CONTRIBUTING.md`](.github/CONTRIBUTING.md) for contribution guidelines and [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md) for PR template.

## Directory Structure

```
coralie-sfu-workdir/
├── assets/              # Static assets (logos, etc.)
│   └── coralie-sfu-logo.png
├── submodules/          # Git submodules (service repos)
│   ├── edgegate/
│   ├── polycore/
│   ├── edgerelay/
│   ├── edgepop/
│   ├── streamcaster/
│   └── roomdirectory/
├── docs/                # Documentation
│   ├── protocol/       # Protocol specs and proto files
│   └── ...
├── deploy/              # Deployment configs
│   └── k8s/            # Kubernetes Kustomize configs
├── hack/                # Helper scripts
├── Makefile            # Root orchestrator
├── docker-compose.yaml # Local development stack
├── .env.example        # Environment variable template
└── README.md           # This file
```

## License

See individual service repositories for license information.
