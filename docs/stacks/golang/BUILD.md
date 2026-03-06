# Go Build Guide

## Prerequisites

- Go 1.25+
- Make
- Docker (for container builds)
- protoc (for proto generation, optional)

## Build Commands

| Command | Scope | Description |
|---------|-------|-------------|
| `make build-all` | All services | Build all Go binaries |
| `make build-<svc>` | Single service | Build one service binary |
| `make docker-build-<svc>` | Single service | Build Docker image |
| `make docker-build-all` | All services | Build all Docker images |
| `make docker-push-<svc>` | Single service | Push image to registry |
| `make docker-push-all` | All services | Push all images |
| `make gen` | Proto | Generate protobuf Go code |
| `make clean` | All | Remove build artifacts |

## Build Inside Submodule

```bash
cd submodules/edgegate
go build -o bin/edgegate ./cmd/edgegate
```

## Docker Build Details

- Multi-stage: `golang:1.25` builder + `gcr.io/distroless/base-debian12:nonroot` runtime
- `CGO_ENABLED=0 GOOS=linux` for static binary
- Proto-gen module copied first (needed by `replace` directive)
- Context is workdir root (not submodule) for Docker builds

## Proto Generation

```bash
# Requires protoc installed
make gen

# Direct script
./hack/gen-proto.sh
```

Output: `docs/protocol/proto/gen/` (shared Go module)

## Versioning

- `VERSION` file at root (currently `0.1.0`)
- Docker tags default to `$(VERSION)`
- Semver release tags: `make bump-patch`, `make bump-minor`, `make bump-major`

## CI/CD

- GitHub Actions workflow: `.github/workflows/extractability.yml`
- Triggered on: schedule (weekly), manual dispatch
- Uses `SUBMODULES_TOKEN` secret for private submodule access
