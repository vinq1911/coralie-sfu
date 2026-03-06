# Dependency Management

## Go Modules

Each submodule has its own `go.mod`. The proto-gen module is shared via `replace` directive:

```
replace github.com/coralie-sfu/coralie-sfu-workdir/docs/protocol/proto/gen => ../../docs/protocol/proto/gen
```

## Key Dependencies

| Dependency | Purpose | Version Policy |
|------------|---------|----------------|
| `pion/webrtc/v4` | WebRTC stack (ICE, DTLS, SRTP) | Track latest v4 |
| `google.golang.org/grpc` | Inter-service RPC | Track latest |
| `google.golang.org/protobuf` | Proto serialization | Track latest |
| `gorilla/websocket` | WebSocket signaling | Stable, minimal updates |
| `livekit/protocol` | LiveKit auth compat | Pin to tested version |
| `go.uber.org/zap` | Structured logging | Track latest |
| `google/uuid` | UUID generation | Track latest |

## Commands

```bash
# Update deps in a submodule
cd submodules/<svc>
go get -u ./...
go mod tidy

# Regenerate proto
make gen
# Or directly:
./hack/gen-proto.sh
```

## Rules

- No `vendor/` directories (gitignored)
- Proto-gen module is canonical; all services depend on it via `replace`
- Pin indirect deps only when a breakage is known
- `go.sum` is committed; `go.mod.sum.bak` is gitignored
