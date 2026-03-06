# System Architecture

See also: `docs/architecture.md` (detailed version with diagrams).

## Overview

Coralie SFU is a Selective Forwarding Unit for real-time media streaming.

```
Publishers --> EdgeGate --> PolyCore --> EdgeRelay --> EdgePop --> Viewers
                                           |
                                      StreamCaster --> RTMP

              RoomDirectory (epoch/lease arbiter for all services)
              Admin API + Admin UI (monitoring/management)
```

## Services

| Service | Role | Ports |
|---------|------|-------|
| EdgeGate | Publisher WebRTC ingest, interactive termination | HTTP 8080 |
| PolyCore | Room owner, compositing, mixing, active speaker | HTTP 8081, gRPC 9092 |
| EdgeRelay | RTP/RTCP replication backbone (UDP) | HTTP 8082, gRPC 9091, UDP 51000-51100 |
| EdgePop | Viewer WebRTC termination | HTTP 8083 |
| StreamCaster | RTMP output from program feed | HTTP 8084 |
| RoomDirectory | Epoch/owner lease arbiter | HTTP 8085, gRPC 9090 |
| Admin API | REST API for monitoring | HTTP 8090 |
| Admin UI | React dashboard | Dev :5173 |

## Data Flow

1. **Publish**: Client connects to EdgeGate via WebRTC (DTLS/SRTP)
2. **Route**: EdgeGate resolves room owner via RoomDirectory, forwards to PolyCore
3. **Compose**: PolyCore mixes/composites into program stream
4. **Replicate**: EdgeRelay distributes program feed via UDP RTP/RTCP
5. **Deliver**: EdgePop terminates WebRTC to viewers
6. **Stream**: StreamCaster pushes RTMP to external platforms

## Key Concepts

| Concept | Description |
|---------|-------------|
| ProgramKey | Identifies a program stream (room + rungs) |
| Epoch | Monotonic counter for room ownership transitions |
| Rung | Quality tier within a program stream |
| Room | Scoped media session with one owner (PolyCore) |
| Control Plane | gRPC-based presence, registration, health |

## Shared Protocol

- Proto definitions: `docs/protocol/proto/`
- Generated Go code: `docs/protocol/proto/gen/`
- Spec: `docs/protocol/SPEC.md`

## Infrastructure

- Docker Compose for local dev
- Kubernetes + Kustomize for staging/production
- ArgoCD ImageUpdater for auto-deploy
- GitHub Actions for CI
