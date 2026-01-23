# Traffic Flow Schema

**Purpose**: Defines the TrafficFlow overlay model used by Admin API and Admin UI to visualize traffic between Coralie SFU components.

**Scope**: Canonical TrafficFlow schema, sampling strategy, and aggregation rules.

**If you are an AI agent**: Traffic flows are overlays on topology, not topology themselves. Never implement traffic computation in UI code. All traffic metrics must originate server-side (Admin API or services).

## Core Principle

**Traffic flows are overlays on topology, not topology themselves.** Nodes and relationships exist independently of traffic. Traffic metrics are ephemeral and time-windowed.

## TrafficFlow Schema (Authoritative)

```typescript
TrafficFlow {
  id: string,                 // stable flow identifier
  edge_id: string,            // references a RelationshipEdge.id
  from_instance_id: string,
  to_instance_id: string,

  direction: "forward" | "bidirectional",

  protocol: "rtp" | "rtcp" | "webrtc" | "grpc" | "udp" | "rtmp",

  metrics: {
    bitrate_bps: number,      // averaged
    packets_per_sec: number,
    packet_loss_pct: number,  // over window
    jitter_ms: number,        // RFC3550-style
    rtt_ms?: number           // optional, only if protocol supports it
  },

  window: {
    duration_ms: number,      // aggregation window
    sample_count: number
  },

  severity: "ok" | "warn" | "critical",

  labels?: {
    room_id?: string,
    epoch?: number,
    ssrcs?: number[],
    codec?: string
  }
}
```

### Schema Rules

- **One RelationshipEdge may have multiple TrafficFlows**: Different protocols, directions, or labels can generate separate flows for the same edge
- **TrafficFlows are ephemeral and time-windowed**: Metrics are computed over a time window and may change or disappear
- **Edge IDs MUST be stable across refreshes**: `edge_id` must remain constant as long as the relationship exists
- **Flow IDs MUST be stable**: `id` must remain constant as long as `edge_id` and flow characteristics (protocol, direction) are stable

## Sampling Strategy (Normative)

### Sampling Point

**Traffic metrics MUST be sampled close to packet IO**:
- RTP send/recv operations
- UDP forward operations
- gRPC request/response boundaries
- **Never in UI**: UI must never sample or compute traffic metrics

### Aggregation Windows (Recommended Defaults)

- **short**: 500ms (UI animation, real-time view)
- **medium**: 2s (default admin view)
- **long**: 10s (historical trend, later)

The aggregation window is specified in `window.duration_ms`. The `window.sample_count` indicates how many samples were aggregated.

### Metric Meanings

- **bitrate_bps**: `bytes_sent * 8 / window_duration_seconds` (averaged over window)
- **packets_per_sec**: `packets / window_duration_seconds`
- **packet_loss_pct**: `(expected_packets - received_packets) / expected_packets * 100` (over window)
- **jitter_ms**: RFC3550 interarrival jitter average (computed over window)
- **rtt_ms**: Round-trip time (only if protocol supports it, e.g., gRPC, WebRTC)

### Severity Mapping (Example, Not Hard-Coded)

Severity is computed server-side (Admin API) based on thresholds:

- **ok**: `loss < 1%` AND `jitter < 20ms`
- **warn**: `loss 1–5%` OR `jitter 20–50ms`
- **critical**: `loss > 5%` OR `jitter > 50ms`

**Admin UI MUST rely on severity provided by Admin API.** UI must never compute severity from raw metrics.

## Flow Identity

**flow_id** (or `id` in schema) must be stable and deterministic:
- Generated from `edge_id` + protocol + direction (e.g., `hash(edge_id + protocol + direction)`)
- Must remain constant as long as `edge_id`, protocol, and direction are stable
- Format: `flow-{hash}` or similar

See [`docs/control-plane/flow-identity.md`](./flow-identity.md) for detailed flow ID generation rules.

## RelationshipEdge Reference

TrafficFlows reference `RelationshipEdge` objects:

```typescript
RelationshipEdge {
  edge_id: string,
  from_node_id: string,
  to_node_id: string,
  kind: "program_sub" | "forwards_to" | "ingest_tap" | ...,
  metadata?: {}
}
```

### Edge Kinds

- **program_sub**: EdgeRelay subscribes to PolyCore program stream
- **forwards_to**: EdgeRelay forwards to EdgePop/StreamCaster
- **ingest_tap**: EdgeGate forwards/taps to PolyCore

## Related Documentation

- **[Control Plane README](./README.md)** - Control plane architecture and traffic aggregation responsibility
- **[Traffic Taps](./traffic-taps.md)** - Where traffic metrics are sampled (packet IO boundaries)
- **[Flow Identity](./flow-identity.md)** - Detailed flow ID and edge ID generation rules
- **[Traffic History](./traffic-history.md)** - Historical storage model
- **[Admin API README](../../submodules/admin-api/README.md)** - Graph API endpoint
