# Routing and Epochs

**Purpose**: Explains epoch/lease semantics, room ownership, and how routing works in the Coralie SFU system.

**Scope**: Covers RoomDirectory lease management, epoch assignment, and how epochs affect program stream routing.

**If you are an AI agent**: When modifying epoch or lease logic, update this document. Epoch semantics are critical for system correctness.

## Epoch Semantics

### What is an Epoch?

An **epoch** is an identifier that represents a period of room ownership. It changes whenever room ownership is transferred.

### Epoch Properties

1. **Uniqueness**: Each epoch is unique within a room
2. **Monotonicity**: Epochs generally increase (but not strictly required)
3. **Invalidation**: Old epochs are invalidated when new epoch is assigned
4. **Binding**: Program streams are bound to epochs

### Epoch Lifecycle

1. **Room Creation**: First epoch assigned when room is created
2. **Lease Acquisition**: New owner acquires lease, gets new epoch
3. **Lease Renewal**: Owner renews lease, keeps same epoch
4. **Lease Release**: Owner releases lease, epoch becomes invalid
5. **Ownership Transfer**: New owner gets new epoch, old epoch invalidated

## RoomService Allocates PolyCore Owner

**RoomService (RoomDirectory) is the authoritative allocator for PolyCore ownership per room.**

### Allocation Model

- **One PolyCore per room**: Each room is assigned exactly one PolyCore instance as owner
- **Epoch management**: Room epochs are maintained by RoomService and incremented on ownership changes
- **Lease-based ownership**: PolyCore ownership is managed via TTL-based leases for failover
- **Horizontal scaling**: RoomService state is shared in Redis (source of truth), allowing multiple RoomService replicas

### Allocation RPCs

RoomService provides the following RPCs for PolyCore allocation:

- **AllocatePolyCore**: Allocates a PolyCore instance as owner for a room
  - Returns: `room_id`, `epoch`, `polycore_instance_id`, `polycore_grpc_addr`, `lease_ttl_ms`, `expires_at_unix_ms`
  - If room already has an owner, returns current owner info
  - Selection algorithm: Chooses PolyCore with lowest `capacity_used_ratio` among healthy instances
- **RenewPolyCoreLease**: Renews the PolyCore lease for a room
  - Only succeeds if requesting PolyCore instance matches current owner
  - Returns: `ok`, `epoch`, `lease_ttl_ms`, `expires_at_unix_ms`
- **MovePolyCoreRoom**: Moves a room to a different PolyCore (admin operation)
  - Bumps epoch and changes owner
  - If `target_polycore_instance_id` is empty, re-runs allocator
  - Returns: `ok`, `new_epoch`, `polycore_instance_id`, `polycore_grpc_addr`
- **WatchRoom**: Streams room state changes (best-effort notifications)
  - Event types: `OWNER_ASSIGNED`, `EPOCH_BUMP`, `LEASE_EXPIRED`
  - **Important**: Watch notifications are best-effort; correctness depends on lease/epoch checks

### Allocation Algorithm

1. List available PolyCore instances from Redis presence keys
2. Filter healthy instances (not overloaded, TTL not expired)
3. Select instance with lowest `capacity_used_ratio`
4. Acquire lease atomically in Redis using `SET NX PX` (lease key with TTL)
5. If lease acquired:
   - Initialize epoch = 1 if room missing
   - Keep existing epoch unless moving
   - Write room owner fields in Redis
6. If lease already exists:
   - Return current owner info (read from Redis)

### Lease Renewal

- Only renew if current lease value matches `polycore_instance_id`
- Otherwise return `FAILED_PRECONDITION` with current owner fields and epoch
- Caller must re-resolve via `AllocatePolyCore` if renewal fails

### Room Move

- Admin operation that bumps epoch and changes owner
- Deletes old lease
- Selects target instance (or re-runs allocator if target not specified)
- Acquires lease for target and updates owner fields

## Lease Management

### RoomDirectory Service

RoomDirectory manages room leases via gRPC:

- **AcquireLease**: Acquire or renew a lease for room ownership
  - Parameters: `room_id`, `owner_id`, `addrs` (owner addresses)
  - Returns: `epoch`, `ttl_ms` (time-to-live in milliseconds)
  - Behavior: Assigns new epoch if room has no lease, expired lease, or different owner. Renews and keeps epoch if same owner.
- **RenewLease**: Renew an existing lease for the same owner and epoch
  - Parameters: `room_id`, `owner_id`, `epoch`
  - Returns: `ttl_ms`, `renewed` (success flag)
  - Behavior: Fails if owner or epoch mismatch, or lease expired
- **ReleaseLease**: Release a room lease
  - Parameters: `room_id`, `owner_id`, `epoch`
  - Returns: `released` (success flag)
  - Behavior: Fails if owner or epoch mismatch
- **ResolveRoom**: Get current room state (owner, epoch, expiration)
  - Parameters: `room_id`
  - Returns: `room_id`, `owner_id`, `epoch`, `expires_at`, `active`
- **WatchRoom**: Stream room state changes (owner, epoch, expiration)
  - Parameters: `room_id`
  - Returns: Stream of `WatchRoomResponse` messages
  - Behavior: Sends initial state immediately, then streams updates on changes

### Lease Properties

- **TTL**: Time-to-live (lease duration, 3-5 seconds default)
- **Owner ID**: Identifier for the lease holder
- **Expiration**: Unix timestamp when lease expires
- **Epoch**: Epoch identifier for this lease period (increments only on new owner acquisition)
- **Addresses**: Owner addresses (for future use in routing)

### Lease Acquisition

When a client (e.g., PolyCore) acquires a lease:

1. Client calls `AcquireLease` with:
   - `room_id`
   - `owner_id`
   - `addrs` (owner addresses, optional)

2. RoomDirectory:
   - If room has no lease or expired lease: Creates/updates lease, assigns new epoch
   - If room has active lease with same owner: Renews lease, keeps same epoch
   - If room has active lease with different owner: Assigns new epoch (ownership transfer)

3. Returns:
   - `epoch`: Assigned epoch identifier (format: "epoch-{number}")
   - `ttl_ms`: Time-to-live in milliseconds (typically 3000-5000ms)

**Important**: Epoch increments ONLY when a new owner acquires the lease. Renewals by the same owner keep the same epoch.

### Lease Renewal

To maintain ownership, owner must renew lease before expiration:

1. Client calls `RenewLease` with:
   - `room_id`
   - `owner_id` (must match current owner)
   - `epoch` (must match current epoch)

2. RoomDirectory:
   - Validates owner and epoch match current lease
   - Renews lease (extends expiration by TTL)
   - Returns new `ttl_ms`

3. If validation fails (owner/epoch mismatch or expired), returns error

**Note**: `AcquireLease` can also be used for renewal (it handles both cases), but `RenewLease` provides explicit renewal semantics and fails fast on mismatches.

### Lease Release

Owner can explicitly release lease:

1. Client calls `ReleaseLease` with:
   - `room_id`
   - `owner_id` (must match current owner)
   - `epoch` (must match current epoch)

2. RoomDirectory:
   - Validates owner and epoch match current lease
   - Releases lease (removes from store)
   - Room becomes available for new owner

3. If validation fails, returns error

**Note**: Leases also expire automatically via TTL expiry (background cleanup every 1 second).

## Routing with Epochs

### Program Stream Registration

When PolyCore registers a program stream with EdgeRelay:

1. PolyCore calls `RegisterProgramFlow` with:
   - `ProgramKey` (includes `room_id`, `epoch`, `rung`)
   - `RtpMapping` (SSRC, payload type, codec)
   - `UdpFlow` (source endpoint)
   - `target_flows` (replication endpoints)

2. EdgeRelay:
   - Validates epoch with RoomDirectory (optional, can cache)
   - Registers flow
   - Begins replicating RTP/RTCP packets

### Epoch Validation

EdgeRelay validates epochs to prevent stale flows:

1. On flow registration: Check epoch matches current room epoch
2. On packet forwarding: Optionally validate epoch (can be cached)
3. On epoch change: Invalidate all flows with old epoch

### Epoch Invalidation

When epoch changes (ownership transfer):

1. RoomDirectory assigns new epoch
2. EdgeRelay detects epoch change (via polling or notification)
3. EdgeRelay invalidates all flows with old epoch
4. New owner (PolyCore) registers new flows with new epoch
5. Viewers (EdgePop) transition to new epoch streams

## ProgramKey and Routing

### ProgramKey Structure

```
ProgramKey {
  room_id: "room-123"
  epoch: "epoch-456"
  rung: 0  // r0, r1, r2, ...
}
```

### Routing by ProgramKey

- **Room ID**: Routes to correct room
- **Epoch**: Ensures stream is from current owner
- **Rung**: Selects quality level (r0 = highest, r1, r2, ... = lower)

### Multi-Rung Routing

PolyCore generates multiple rungs (r0, r1, r2, ...):

- Each rung is a separate ProgramKey (same `room_id`, `epoch`, different `rung`)
- EdgeRelay replicates each rung independently
- EdgePop selects appropriate rung based on viewer capabilities

## EdgeRelay Flow Management

### Flow Registration

EdgeRelay maintains flow state per ProgramKey:

- **Source Flow**: UDP endpoint where PolyCore sends RTP/RTCP
- **Target Flows**: UDP endpoints where EdgeRelay replicates packets
- **RTP Mapping**: SSRC, payload type, codec information
- **Epoch**: Validated against RoomDirectory

### Flow Replication

EdgeRelay replicates RTP/RTCP packets:

1. Receives packet on source UDP endpoint
2. Looks up flow by ProgramKey (from packet SSRC/port mapping)
3. Validates epoch (cached, periodically refreshed)
4. Forwards packet to all registered target flows

### Flow Invalidation

Flows are invalidated when:

- Epoch changes (ownership transfer)
- Flow explicitly unregistered
- Lease expires (if EdgeRelay checks)

## Viewer Routing

### EdgePop Flow Selection

EdgePop selects program flow for viewers:

1. Viewer connects to EdgePop
2. EdgePop queries EdgeRelay for available flows (by `room_id`)
3. EdgeRelay returns flows with current epoch
4. EdgePop selects appropriate rung based on:
   - Viewer device capabilities
   - Network conditions
   - Adaptive bitrate logic

### Epoch Transition Handling

When epoch changes while viewer is watching:

1. EdgeRelay stops forwarding old epoch packets
2. EdgePop detects flow interruption
3. EdgePop queries EdgeRelay for new epoch flows
4. EdgePop requests keyframe from new owner (PolyCore)
5. Viewer transitions to new epoch stream

## Consistency Guarantees

### Epoch Consistency

- **At-most-once**: Each epoch is used at most once per room
- **Monotonicity**: Epochs generally increase (not strictly required)
- **Invalidation**: Old epochs are invalidated promptly

### Flow Consistency

- **Epoch Validation**: Flows are validated against current epoch
- **Stale Flow Rejection**: Flows with old epochs are rejected
- **Cleanup**: Stale flows are cleaned up on epoch change

## Failure Scenarios

### Lease Expiration

If lease expires without renewal:

1. RoomDirectory marks lease as expired
2. Room becomes available for new owner
3. EdgeRelay invalidates flows (if it checks)
4. New owner can acquire lease and get new epoch

### Network Partition

If RoomDirectory is partitioned:

- EdgeRelay may continue forwarding with cached epoch
- New owner cannot acquire lease
- System degrades gracefully (existing flows continue)

### Epoch Mismatch

If EdgeRelay receives flow with mismatched epoch:

- Flow registration is rejected
- Error returned to PolyCore
- PolyCore must refresh epoch and retry

## Implementation Details

### In-Memory Lease Store

RoomDirectory uses an in-memory lease store with the following properties:

- **Storage**: `room_id -> {owner_id, epoch, expires_at, addrs}`
- **TTL Expiry**: Background goroutine removes expired leases every 1 second
- **Epoch Management**: Epoch counter per room, increments only on new owner acquisition
- **Thread Safety**: All operations are protected by RWMutex
- **Context Awareness**: Expiry loop respects context cancellation for clean shutdown

### WatchRoom Streaming

The `WatchRoom` RPC provides real-time updates on room state changes:

- Sends initial state immediately upon connection
- Streams updates whenever lease changes (acquisition, renewal, release, expiry)
- Handles client disconnection gracefully
- Uses non-blocking channel sends to prevent goroutine leaks

### Clean Shutdown

All components respect context cancellation:

- Lease store expiry loop exits on `ctx.Done()`
- gRPC server uses `GracefulStop()` with timeout
- HTTP server uses `Shutdown()` with timeout
- All goroutines have clear exit paths

## Event Broadcasting (MQTT Note)

**MQTT can be used for broadcasting presence/events across instances, but MUST NOT be used as the sole correctness mechanism for ownership.**

### Correctness Requirements

- **Redis (or equivalent transactional store) is required** for lease/epoch correctness
- Redis provides atomic operations (SET NX PX) that ensure exclusive ownership
- MQTT is best-effort and does not provide transactional guarantees

### MQTT Use Cases (Optional)

MQTT can be used for:
- Broadcasting presence updates (best-effort notifications)
- Broadcasting room events (best-effort notifications)
- Reducing load on Redis (by caching presence data)

**Important**: MQTT notifications are best-effort. Correctness must always be verified via Redis:
- Before accepting a lease, verify in Redis
- Before renewing a lease, verify in Redis
- Before moving a room, verify in Redis

### WatchRoom Notifications

The `WatchRoom` RPC provides best-effort notifications:
- Can be implemented via polling (current implementation)
- Can be enhanced with Redis Pub/Sub (optional)
- Can be enhanced with MQTT (optional)
- **Must not replace lease/epoch checks** - correctness depends on Redis

## Best Practices

1. **Renew Leases**: Renew leases before expiration (recommended: renew at 50% of TTL)
2. **Use WatchRoom**: Subscribe to room changes via `WatchRoom` for real-time updates (best-effort)
3. **Validate Epochs**: Always validate epochs when registering flows
4. **Handle Transitions**: Gracefully handle epoch transitions (watch for epoch changes)
5. **Cleanup Stale Flows**: Invalidate stale flows promptly on epoch change
6. **Monitor Leases**: Monitor lease health and expiration
7. **Respect Context**: All RPCs respect context cancellation for proper cleanup
8. **Verify in Redis**: Always verify lease/epoch state in Redis, not just from notifications