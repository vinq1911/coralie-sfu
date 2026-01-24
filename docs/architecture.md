# Coralie SFU Architecture

**Purpose**: Provides a high-level overview of the Coralie SFU system architecture, component interactions, and data flow.

**Scope**: Covers all six core services (EdgeGate, PolyCore, EdgeRelay, EdgePop, StreamCaster, RoomDirectory) and their relationships.

**If you are an AI agent**: When adding new services or changing component interactions, update this document. Keep diagrams and descriptions accurate.

## Diagrams

Architecture diagrams are maintained as version-controlled Mermaid (`.mmd`) files in [`docs/diagrams/`](./diagrams/README.md). The Mermaid sources are the canonical source of truth.

- **System Architecture**: [`docs/diagrams/architecture.mmd`](./diagrams/architecture.mmd) - High-level overview of all services and communication patterns
- **Room Lifecycle**: [`docs/diagrams/room-lifecycle.mmd`](./diagrams/room-lifecycle.mmd) - Room ownership, epoch management, and failover scenarios

See [`docs/diagrams/README.md`](./diagrams/README.md) for instructions on rendering diagrams to SVG for import into Miro, draw.io, or other tools.

**Architectural Guardrails**: 
- **[PR Review Checklist](./review-checklist.md)** - PR review checklist to prevent architectural drift
- **[System Invariants](./invariants.md)** - Documented invariants for future enforcement
- **[GitHub PR Template](../.github/PULL_REQUEST_TEMPLATE.md)** - PR template with embedded checklist

**Control Plane**:
- **[Control Plane README](./control-plane/README.md)** - Control plane architecture and service compliance
- **[Service Compliance Checklist](./control-plane/service-compliance-checklist.md)** - Mandatory requirements for all services
- **[Service Template](./control-plane/service-template.md)** - Template for new services

## System Overview

The Coralie SFU is a Selective Forwarding Unit designed for real-time media streaming with support for:
- WebRTC publisher ingestion
- Program stream compositing and mixing
- UDP-based replication backbone
- WebRTC viewer distribution
- RTMP streaming output
- Room and epoch management

## Core Services

### EdgeGate

**Role**: Publisher ingest / interactive terminator

**Responsibilities**:
- Terminates WebRTC connections from publishers
- Handles SRTP/DTLS for media encryption
- Receives RTP/RTCP packets from publishers
- Forwards media to PolyCore for processing
- Supports interactive publishers (bidirectional media)
- Resolves PolyCore owner via RoomService (primary path)
- Calls PolyCore `EnsureRoom` before allowing room to proceed

**Interfaces**:
- WebRTC (ICE/STUN/TURN, DTLS, SRTP)
- HTTP: `/healthz`, `/metrics` on `HTTP_PORT`

**Dependencies**:
- RoomService (gRPC client for PolyCore allocation)
- PolyCore (gRPC client for EnsureRoom)
- Pion WebRTC stack (ICE, STUN, DTLS, SRTP)
- RTP/RTCP processing

**PolyCore Resolution**:
- **Primary path**: Obtains PolyCore address via RoomService `AllocatePolyCore` RPC
- **DEV fallback**: Optional static locator using `POLYCORE_ENDPOINTS` env var (DEV-only, disabled by default)

### PolyCore

**Role**: Room owner; composite program source; active speaker; mixing/compositing

**Responsibilities**:
- Owns room state and program stream generation (assigned by RoomService)
- Performs active speaker detection
- Mixes/composites multiple input streams
- Generates multiple rendition rungs (r0, r1, r2, ...)
- Injects keyframes (H.264 IDR frames)
- Registers program flows with EdgeRelay
- Publishes presence stats to Redis (capacity, rooms_active, etc.)
- Implements `EnsureRoom` RPC for idempotent room creation

**Interfaces**:
- Receives RTP/RTCP from EdgeGate
- Registers with EdgeRelay (gRPC)
- HTTP: `/healthz`, `/metrics` on `HTTP_PORT`
- gRPC: `ProgramSource.EnsureRoom` (idempotent room creation)

**Dependencies**:
- RoomService (gRPC client for allocation)
- EdgeRelay (gRPC client)
- Redis (presence heartbeat)
- RTP/RTCP processing
- H.264 encoding/transcoding (future)

**Room Ownership**:
- **Room pinned to one PolyCore owner**: Each room is assigned exactly one PolyCore instance
- **Failover via lease/epoch**: Ownership is managed via TTL-based leases; epochs increment on ownership changes
- **Allocation**: RoomService (RoomDirectory) is the authoritative allocator

### EdgeRelay

**Role**: Program feed replication backbone (RTP/RTCP over UDP)

**Responsibilities**:
- Receives program stream registrations from PolyCore
- Replicates RTP/RTCP packets via UDP
- Maintains flow state per ProgramKey
- Validates epoch consistency
- Provides gRPC API for flow management

**Interfaces**:
- UDP: RTP/RTCP packet replication
- gRPC: Flow registration and query
- HTTP: `/healthz`, `/metrics` on `HTTP_PORT`

**Dependencies**:
- RoomDirectory (gRPC client for epoch validation)
- UDP networking

### EdgePop

**Role**: Viewer edge terminator (WebRTC to viewers; pulls program feed via EdgeRelay)

**Responsibilities**:
- Terminates WebRTC connections to viewers
- Pulls program feed from EdgeRelay
- Handles SRTP/DTLS for viewer connections
- Performs adaptive bitrate selection
- Requests keyframes when needed

**Interfaces**:
- WebRTC (ICE/STUN/TURN, DTLS, SRTP)
- Pulls from EdgeRelay (UDP)
- HTTP: `/healthz`, `/metrics` on `HTTP_PORT`

**Dependencies**:
- Pion WebRTC stack
- EdgeRelay (UDP client)
- RTP/RTCP processing

### StreamCaster

**Role**: RTMP edge (receives H.264 program; pushes RTMP)

**Responsibilities**:
- Receives H.264 program stream (from EdgeRelay or PolyCore)
- Transcodes/repackages to RTMP format
- Pushes RTMP stream to external RTMP servers
- Supports multiple RTMP destinations

**Interfaces**:
- Receives program stream (UDP or internal)
- RTMP output
- HTTP: `/healthz`, `/metrics` on `HTTP_PORT`

**Dependencies**:
- RTMP client library
- H.264 processing

### RoomDirectory

**Role**: Epoch/owner lease arbiter (gRPC) and instance registry (ControlDirectory)

**Responsibilities**:
- Manages room ownership leases
- Assigns and validates epochs
- Tracks active rooms
- Provides room metadata (renditions, owner, etc.)
- **Cluster presence**: Via ControlDirectory extension, tracks service instance presence with TTL-based registry

**Interfaces**:
- gRPC: Room lease management (RoomDirectory service)
- gRPC: Instance registry (ControlDirectory service)
- HTTP: `/healthz`, `/metrics`, `/api/v1/instances` on `HTTP_PORT`

**Dependencies**:
- gRPC server
- Lease storage (in-memory)
- Instance registry storage (in-memory, TTL-based)

**Cluster Presence**: Cluster presence is tracked via ControlDirectory (RoomDirectory extension). Service instances register themselves with TTL-based heartbeats, enabling automatic discovery and failover detection. See [`docs/control-plane.md`](./control-plane.md) for details.

## Data Flow

### Publisher → Viewer Flow

1. **Publisher connects** to EdgeGate via WebRTC
2. **EdgeGate** terminates WebRTC, extracts RTP/RTCP
3. **EdgeGate** forwards RTP/RTCP to PolyCore
4. **PolyCore** processes streams (active speaker, mixing)
5. **PolyCore** generates program stream (multiple rungs)
6. **PolyCore** registers program flow with EdgeRelay
7. **EdgeRelay** replicates RTP/RTCP via UDP
8. **EdgePop** pulls from EdgeRelay
9. **EdgePop** delivers to viewers via WebRTC

### Room Management Flow

1. **Client** requests room creation via RoomDirectory
2. **RoomDirectory** assigns epoch and returns lease
3. **PolyCore** acquires lease and becomes room owner
4. **PolyCore** registers program flows with EdgeRelay (epoch included)
5. **EdgeRelay** validates epoch with RoomDirectory
6. On ownership change, **RoomDirectory** assigns new epoch
7. **EdgeRelay** invalidates old epoch flows

### Keyframe Flow

1. **EdgePop** detects need for keyframe (new viewer, quality switch)
2. **EdgePop** requests keyframe (via EdgeRelay or directly to PolyCore)
3. **PolyCore** generates H.264 IDR frame
4. **Keyframe** propagates through EdgeRelay
5. **Viewers** receive keyframe and begin decoding

## Network Topology

```
[Publishers] --WebRTC--> [EdgeGate] --RTP/RTCP--> [PolyCore]
                                                          |
                                                          v
[Viewers] <--WebRTC-- [EdgePop] <--UDP RTP/RTCP-- [EdgeRelay] <--gRPC-- [PolyCore]
                                                                  |
                                                                  v
                                                          [RoomDirectory]
                                                                  |
                                                                  v
[RTMP Servers] <--RTMP-- [StreamCaster] <--UDP RTP/RTCP-- [EdgeRelay]
```

## Scalability Considerations

- **EdgeRelay**: Can be horizontally scaled; each instance handles subset of flows
- **EdgePop**: Stateless; can be scaled based on viewer count
- **PolyCore**: Stateful per room; one instance per room (or room sharding)
- **RoomDirectory**: Can be clustered with shared storage
- **EdgeGate**: Stateless per publisher; can be scaled

## Deployment Patterns

- **Single-region**: All services in one region
- **Multi-region**: EdgePop/EdgeGate at edge; PolyCore/EdgeRelay centralized
- **Hybrid**: Core services (PolyCore, RoomDirectory) centralized; edge services distributed

See `docs/kubernetes-deploy.md` for deployment details.
