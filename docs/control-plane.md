# Control Plane Architecture

**Purpose**: Documents the control plane architecture for Coralie SFU, including room leases, epochs, and instance registry.

**Scope**: Covers RoomDirectory service, ControlDirectory extension, lease management, and instance presence tracking.

**If you are an AI agent**: When modifying control plane logic, ensure lease and instance TTL expiry is handled correctly. All services must respect context cancellation.

## Overview

The Coralie SFU control plane consists of two main components:

1. **RoomDirectory**: Manages room ownership leases and epochs
2. **ControlDirectory**: Extends RoomDirectory with instance registry for cluster presence tracking

Both components are implemented in the `roomdirectory` service.

## Room Leases and Epochs

See [`docs/routing-and-epochs.md`](./routing-and-epochs.md) for detailed documentation on room leases and epoch management.

### Key Concepts

- **Room Lease**: A time-bound ownership claim on a room by a PolyCore instance
- **Epoch**: A monotonically increasing identifier that changes when room ownership changes
- **TTL**: Time-to-live for leases (default: 4 seconds)
- **Lease Renewal**: Extends TTL without changing epoch (same owner)
- **Lease Acquisition**: May assign new epoch if owner changes

## Instance Registry

The **ControlDirectory** service extends RoomDirectory with an instance registry for tracking service instance presence in the cluster.

### Instance Registry Model

**Purpose**: Track which service instances are active in the cluster, their capabilities, and runtime statistics.

**Key Features**:
- **TTL-based presence**: Instances must heartbeat periodically (default: 4 seconds)
- **Automatic expiry**: Instances that fail to heartbeat are automatically removed
- **Watch events**: Clients can watch for instance upsert, delete, and stale events
- **Service type filtering**: List and watch can filter by service type

### Instance Information

Each registered instance includes:

- **Instance ID**: Unique identifier (UUID string)
- **Service Type**: Enum (EdgeGate, PolyCore, EdgeRelay, EdgePop, StreamCaster, RoomDirectory)
- **Version**: Service version string
- **Started At**: Unix timestamp in milliseconds
- **Advertised Addresses**: List of network addresses where the instance can be reached
- **Node ID**: Identifier for the node/host where the instance runs
- **Capabilities**: Key-value map of instance capabilities

### Instance Statistics

Runtime statistics tracked per instance:

- **CPU Percentage**: CPU usage
- **Memory Bytes**: Memory usage in bytes
- **Rooms**: Number of active rooms
- **Publishers**: Number of active publishers
- **Viewers**: Number of active viewers
- **Rx Bps**: Receive bitrate (bits per second)
- **Tx Bps**: Transmit bitrate (bits per second)

### gRPC API

**ControlDirectory Service**:

- `RegisterInstance(InstanceInfo) -> RegisterInstanceResponse{ttl_ms}`
- `Heartbeat(HeartbeatRequest{instance_id, stats}) -> HeartbeatResponse{ttl_ms}`
- `UnregisterInstance(UnregisterInstanceRequest{instance_id}) -> UnregisterInstanceResponse`
- `ListInstances(ListInstancesRequest{service_type?}) -> ListInstancesResponse{instances[]}`
- `WatchInstances(WatchInstancesRequest{service_type?}) -> stream InstanceEvent`

**Event Types**:
- `EVENT_TYPE_UPSERT`: Instance registered or updated (via RegisterInstance or Heartbeat)
- `EVENT_TYPE_DELETE`: Instance explicitly unregistered
- `EVENT_TYPE_STALE`: Instance expired due to TTL timeout

### HTTP API

**GET /api/v1/instances**:
- Returns JSON list of all active instances
- Optional query parameter: `service_type` (filters by service type)
- Example: `GET /api/v1/instances?service_type=polycore`

### Usage Pattern

1. **On Startup**: Service calls `RegisterInstance` with instance information
2. **Periodically**: Service calls `Heartbeat` to renew TTL and update statistics (every ~2 seconds, before TTL expires)
3. **On Shutdown**: Service calls `UnregisterInstance` to explicitly remove itself
4. **Monitoring**: Other services can `ListInstances` or `WatchInstances` to discover active instances

### TTL and Expiry

- **Default TTL**: 4 seconds
- **Heartbeat Interval**: Services should heartbeat every 2 seconds (half of TTL)
- **Expiry Check**: Background goroutine checks for expired instances every 1 second
- **Stale Events**: Expired instances generate `EVENT_TYPE_STALE` events

### Watch Events

Clients can subscribe to instance events via `WatchInstances`:

- **Initial State**: Watch does not send initial state (unlike `WatchRoom`)
- **Event Stream**: Streams events as they occur (upsert, delete, stale)
- **Filtering**: Can filter by service type
- **Client Disconnection**: Stream closes when client disconnects

## Implementation Details

### Store Implementation

- **In-Memory**: Both lease and instance stores are in-memory (no persistence)
- **Thread-Safe**: All operations are protected by mutexes
- **Background Goroutines**: TTL expiry runs in background goroutines that respect context cancellation
- **No Goroutine Leaks**: All goroutines exit cleanly on context cancellation

### Service Integration

The `roomdirectory` service implements both RoomDirectory and ControlDirectory:

- **gRPC Server**: Registers both services on the same gRPC server
- **HTTP Server**: Exposes `/api/v1/instances` endpoint
- **Shared Context**: Both stores use the same root context for graceful shutdown

## Related Documentation

- **[Routing and Epochs](./routing-and-epochs.md)** - Room lease and epoch management
- **[Architecture](./architecture.md)** - System overview
- **[Protocol Specification](./protocol/SPEC.md)** - Proto definitions
