# Setup Guide

## Prerequisites

| Tool | Version | Required For |
|------|---------|-------------|
| Go | 1.25+ | Building services |
| Docker | Latest | Container builds, docker-compose |
| docker-compose | Latest | Local dev stack |
| Make | Any | Build orchestration |
| Git | Any | Submodule management |
| kubectl | Latest | K8s deployment (optional) |
| Kustomize | Latest | K8s overlays (optional) |
| protoc | Latest | Proto generation (optional) |
| Node.js | 18+ | WebRTC test client, admin UI (optional) |

## Step-by-Step

### 1. Clone

```bash
git clone <repo-url> coralie-sfu-workdir
cd coralie-sfu-workdir
```

### 2. Environment

```bash
cp .env.example .env
# Edit .env:
#   ROOM_ID=room-1           (required for polycore)
#   GITHUB_TOKEN=ghp_...     (required for submodules)
```

### 3. Git Auth for Submodules

```bash
source <(grep GITHUB_TOKEN .env | sed 's/^/export /')
git config --global url."https://${GITHUB_TOKEN}@github.com/".insteadOf "https://github.com/"
```

### 4. Initialize Submodules

```bash
git submodule update --init --recursive
```

### 5. Build

```bash
make build-all
```

### 6. Run

```bash
# Full stack (docker-compose)
make dev-up
make smoke        # Verify health

# Or local processes
make run-dev
```

### 7. Verify

```bash
curl http://localhost:8080/healthz   # EdgeGate
curl http://localhost:8081/healthz   # PolyCore
curl http://localhost:8085/healthz   # RoomDirectory
```

## Troubleshooting

| Problem | Solution |
|---------|---------|
| Submodule clone fails | Check `GITHUB_TOKEN` in `.env` and git config |
| Port conflict | Edit port vars in `.env` |
| Docker build fails | Ensure `docs/protocol/proto/gen` exists |
| `ROOM_ID` error | Set `ROOM_ID` in `.env` (required for polycore) |
| Proto import error | Run `make gen` to regenerate |
