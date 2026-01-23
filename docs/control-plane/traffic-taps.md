# Traffic Tap Locations

**Purpose**: Defines the authoritative packet IO boundaries where traffic metrics are sampled in Coralie SFU.

**Scope**: Tap points in PolyCore and EdgeRelay where traffic metrics are collected.

**If you are an AI agent**: Traffic metrics are sampled only at packet IO boundaries (send/recv), never inferred from topology or control messages. Do not sample traffic anywhere else. Do not add packet-level logging by default.

## Core Rule

**Traffic metrics are sampled only at packet IO boundaries (send/recv), never inferred from topology or control messages.**

## PolyCore Tap Points

### 1. Publisher RTP Ingress (EdgeGate → PolyCore)

**Tap location**: UDP recv loop or SRTP decrypt boundary

**Metrics**:
- `rx_packets`: Number of RTP packets received
- `rx_bytes`: Total bytes received
- Optional SSRC-level counters (bounded to prevent cardinality explosion)

**Flow labels**:
- `room_id`: Room identifier
- `ssrcs`: RTP SSRC values (if known)
- `codec`: Codec identifier (if known)

**Flow intent**:
- `protocol`: `rtp`
- `from`: `edgegate-instance`
- `to`: `polycore-instance`
- `direction`: `forward`

### 2. Program RTP Egress (PolyCore → EdgeRelay)

**Tap location**: UDP send loop emitting program RTP

**Metrics**:
- `tx_packets`: Number of RTP packets sent
- `tx_bytes`: Total bytes sent
- Per rendition (r0/r1/r2) if applicable

**Flow labels**:
- `room_id`: Room identifier
- `epoch`: Current epoch
- `rendition`: Rendition rung (r0, r1, r2, etc.)
- `ssrc`: RTP SSRC for this rendition

**Flow intent**:
- `protocol`: `rtp`
- `from`: `polycore-instance`
- `to`: `edgerelay-instance`
- `direction`: `forward`

### 3. Program Subscription Control Boundary

**Not traffic**: This is a control-plane operation used to create/update RelationshipEdges.

**Triggered by**: `SubscribeProgram` / `UnsubscribeProgram` RPCs

**Purpose**: Establishes topology edges, not traffic flows.

## EdgeRelay Tap Points

### 1. Upstream Receive (PolyCore → EdgeRelay)

**Tap location**: UDP recv loop

**Metrics**:
- `rx_packets`: Number of RTP packets received
- `rx_bytes`: Total bytes received
- `interarrival_jitter_ms`: RFC3550-style interarrival jitter estimate (cheap accumulator)

**Flow labels**:
- `room_id`: Room identifier
- `epoch`: Current epoch
- `rendition`: Rendition rung (if applicable)

**Flow intent**:
- `protocol`: `rtp`
- `from`: `polycore-instance`
- `to`: `edgerelay-instance`
- `direction`: `forward`

### 2. Per-Target Forwarding (EdgeRelay → EdgePop / StreamCaster)

**Tap location**: Immediately before UDP send per target

**Metrics**:
- `tx_packets`: Number of RTP packets sent per downstream instance
- `tx_bytes`: Total bytes sent per downstream instance
- `send_failures`: Number of send failures/drops

**Flow labels**:
- `room_id`: Room identifier
- `epoch`: Current epoch
- `target_instance_id`: Downstream instance identifier

**Flow intent**:
- `protocol`: `rtp`
- `from`: `edgerelay-instance`
- `to`: `edgepop-instance` or `streamcaster-instance`
- `direction`: `forward`

### 3. Epoch Transition Boundary

**Not traffic**: This is a control-plane operation.

**Actions**:
- Reset traffic accumulators when epoch changes
- Emit topology edge change event (control-plane only)

**Purpose**: Ensures traffic metrics are not mixed across epochs.

## Sampling Rules

1. **Only at IO boundaries**: Metrics are sampled at packet send/recv operations
2. **No inference**: Traffic is never inferred from control messages or topology
3. **Bounded cardinality**: SSRC-level counters must be bounded to prevent cardinality explosion
4. **No per-packet logging**: Packet-level logging is disabled by default

## Related Documentation

- **[Traffic Flow Schema](./traffic-flow.md)** - TrafficFlow schema and metrics
- **[Flow Identity](./flow-identity.md)** - Edge ID and Flow ID generation rules
- **[Traffic History](./traffic-history.md)** - Historical storage model
- **[Control Plane README](./README.md)** - Control plane architecture
