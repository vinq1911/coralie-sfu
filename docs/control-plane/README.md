# Control Plane

**Purpose**: Defines the control plane architecture, service compliance requirements, and presence/control contracts for Coralie SFU services.

**Scope**: ControlDirectory (instance registry), ControlService (per-instance control endpoints), presence announcing, and service compliance standards.

**If you are an AI agent**: All services MUST implement ControlService and presence announcing. Never skip control endpoints. Never invent stats; use 0 and document TODO if metrics are not yet available.

## Overview

The Coralie SFU control plane provides:

1. **ControlDirectory**: Instance registry for cluster presence tracking (RoomDirectory extension)
2. **ControlService**: Per-instance control endpoints (gRPC + HTTP) for monitoring and safe operations
3. **Presence Announcing**: Automatic registration and heartbeating to ControlDirectory

## ControlDirectory

**What it is**: ControlDirectory is the RoomDirectory service extended with an instance registry. It tracks which service instances are active in the cluster, their capabilities, and runtime statistics.

**Location**: Implemented in `submodules/roomdirectory` service.

**Key Features**:
- TTL-based presence (default: 4 seconds)
- Automatic expiry of stale instances
- Watch events for instance lifecycle changes
- Service type filtering

See [`docs/control-plane.md`](../control-plane.md) for detailed instance registry documentation.

## Service Compliance Requirements

Every Coralie SFU service MUST implement:

### 1. ControlService (gRPC)

**Required RPCs**:
- `GetInfo(GetInfoRequest) -> GetInfoResponse`: Returns instance identity, version, uptime
- `GetStats(GetStatsRequest) -> GetStatsResponse`: Returns instance statistics
- `SetLogLevel(SetLogLevelRequest) -> SetLogLevelResponse`: Safe operation to adjust logging verbosity
- `Drain(DrainRequest) -> DrainResponse`: Marks instance draining (stops accepting new work)
- `Resume(ResumeRequest) -> ResumeResponse`: Clears draining flag
- `WatchStatus(WatchStatusRequest) -> stream StatusEvent`: Optional but recommended; streams status changes

**Rules**:
- All RPCs must respect context cancellation
- `Drain` must be safe (no destructive operations)
- Stats must come from a single source (no duplication)

### 2. HTTP Endpoints

**Required endpoints**:
- `GET /healthz`: Always returns 200 if process is alive
- `GET /readyz`: Returns 200 only if dependencies are reachable (ControlDirectory, etc.)
- `GET /metrics`: Returns Prometheus metrics (text/plain) or minimal stub with TODO

**Rules**:
- `/healthz` must be lightweight (no external calls)
- `/readyz` may check dependencies (ControlDirectory connectivity, etc.)
- `/metrics` must be valid text/plain even if minimal

### 3. Presence Announcing

**Required behavior**:
- `RegisterInstance` on startup to ControlDirectory
- `Heartbeat` every 1 second (or configured interval)
- TTL: 4 seconds (or configured)
- `UnregisterInstance` best-effort on shutdown

**Required identity fields**:
- `instance_id`: Unique identifier (UUID string)
- `service_type`: Enum (EdgeGate, PolyCore, EdgeRelay, EdgePop, StreamCaster, RoomDirectory)
- `version`: Service version string
- `node_id`: Optional node/host identifier
- `advertised_addrs`: List of network addresses where instance can be reached

**Required stats fields** (even if zero):
- `rooms`: Number of active rooms
- `publishers`: Number of active publishers
- `viewers`: Number of active viewers
- `rx_bps`: Receive bitrate (bits per second)
- `tx_bps`: Transmit bitrate (bits per second)
- `cpu_pct`: CPU usage percentage
- `mem_bytes`: Memory usage in bytes

**Rules**:
- Stats must come from the same source as `GetStats` (single source of truth)
- Avoid allocations: no `fmt.Sprintf` in hot paths; reuse structs
- Heartbeats must not allocate heavily

### 4. Configuration

**Required environment variables**:
- `CONTROL_ADDR` (or `ROOMDIRECTORY_ADDR`): ControlDirectory address
- `SERVICE_GRPC_ADDR` / `SERVICE_HTTP_ADDR`: Service addresses (if not using defaults)
- `INSTANCE_NODE_ID`: Optional node identifier
- `INSTANCE_ADVERTISED_ADDRS`: Optional comma-separated advertised addresses

### 5. Make Targets

**Required targets**:
- `make run`: Start the service
- `make dev`: Start with hot reload (if applicable)
- `make kill`: Terminate the service (must work even if service doesn't exit gracefully)

## Traffic Overlay Future-Proofing

**Important**: Traffic flows are overlays on topology, not topology themselves. Nodes and relationships exist independently of traffic.

- Traffic metrics are sampled and aggregated server-side (Admin API)
- Admin UI only renders `flows[]` provided by Admin API
- UI never computes bitrate, loss, or jitter
- UI never infers traffic from edge presence

See [`docs/control-plane/traffic-flow.md`](./traffic-flow.md) for detailed traffic flow schema.

## Service Compliance Checklist

See [`docs/control-plane/service-compliance-checklist.md`](./service-compliance-checklist.md) for a strict PR review checklist.

## Service Template

See [`docs/control-plane/service-template.md`](./service-template.md) for a template describing required structure, packages, and files for new services.

## Related Documentation

- **[Control Plane Architecture](../control-plane.md)** - Detailed instance registry documentation
- **[Traffic Flow Schema](./traffic-flow.md)** - TrafficFlow overlay model
- **[Flow Identity](./flow-identity.md)** - Flow ID generation rules
- **[Architecture](../architecture.md)** - System overview
