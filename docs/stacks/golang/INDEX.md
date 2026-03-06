# Go Stack Index

Coralie SFU is a multi-module Go project (Go 1.25+).

## Guides

| Guide | Purpose |
|-------|---------|
| [BUILD.md](BUILD.md) | Build commands, Docker images, proto generation |
| [DEVELOPMENT.md](DEVELOPMENT.md) | Dev workflow, hot reload, docker-compose |
| [TESTING.md](TESTING.md) | Test levels, commands, conventions |
| [SECURITY.md](SECURITY.md) | Auth, encryption, secure coding for Go |

## Services (Go)

| Service | Port (HTTP) | Port (gRPC) | Module Path |
|---------|-------------|-------------|-------------|
| edgegate | 8080 | - | `github.com/coralie-sfu/coralie-sfu-edgegate` |
| polycore | 8081 | 9092 | `github.com/coralie-sfu/coralie-sfu-polycore` |
| edgerelay | 8082 | 9091 | `github.com/coralie-sfu/coralie-sfu-edgerelay` |
| edgepop | 8083 | - | `github.com/coralie-sfu/coralie-sfu-edgepop` |
| streamcaster | 8084 | - | `github.com/coralie-sfu/coralie-sfu-streamcaster` |
| roomdirectory | 8085 | 9090 | `github.com/coralie-sfu/coralie-sfu-roomdirectory` |
| admin-api | 8090 | - | `github.com/coralie-sfu/coralie-sfu-admin-api` |

## Key Dependencies

- **Pion** (`pion/webrtc/v4`) - WebRTC stack
- **gRPC** (`google.golang.org/grpc`) - Inter-service RPC
- **Zap** (`go.uber.org/zap`) - Structured logging
- **Protobuf** - Shared protocol definitions in `docs/protocol/proto/gen`
