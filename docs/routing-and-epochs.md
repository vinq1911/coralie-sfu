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

## Lease Management

### RoomDirectory Service

RoomDirectory manages room leases:

- **AcquireRoomLease**: Acquire or renew a lease
- **ReleaseRoomLease**: Release a lease
- **GetRoomInfo**: Get current room state (including epoch)
- **ListActiveRooms**: List all rooms with active leases

### Lease Properties

- **TTL**: Time-to-live (lease duration)
- **Owner ID**: Identifier for the lease holder
- **Expiration**: Unix timestamp when lease expires
- **Epoch**: Epoch identifier for this lease period

### Lease Acquisition

When a client (e.g., PolyCore) acquires a lease:

1. Client calls `AcquireRoomLease` with:
   - `room_id`
   - `owner_id`
   - `ttl_seconds`

2. RoomDirectory:
   - If room doesn't exist: Creates room, assigns new epoch
   - If room exists and lease expired: Assigns new epoch
   - If room exists and lease active: Renews lease, keeps epoch (if same owner) or assigns new epoch (if different owner)

3. Returns:
   - `epoch`: Assigned epoch identifier
   - `expires_at`: Lease expiration timestamp
   - `acquired`: Whether lease was newly acquired (vs renewed)

### Lease Renewal

To maintain ownership, owner must renew lease before expiration:

1. Client calls `AcquireRoomLease` before `expires_at`
2. RoomDirectory renews lease (extends `expires_at`)
3. Epoch remains the same (if same owner)

### Lease Release

Owner can explicitly release lease:

1. Client calls `ReleaseRoomLease` with:
   - `room_id`
   - `epoch` (must match current epoch)

2. RoomDirectory:
   - Validates epoch matches current epoch
   - Releases lease
   - Room becomes available for new owner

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

## Best Practices

1. **Renew Leases**: Renew leases before expiration
2. **Validate Epochs**: Always validate epochs when registering flows
3. **Handle Transitions**: Gracefully handle epoch transitions
4. **Cleanup Stale Flows**: Invalidate stale flows promptly
5. **Monitor Leases**: Monitor lease health and expiration
