# Traffic History Storage

**Purpose**: Defines how traffic history is stored for inspection, debugging, and trend analysis.

**Scope**: Storage models for aggregated traffic samples, retention policies, and storage options.

**If you are an AI agent**: Do not introduce TSDBs prematurely. Start with ring buffers unless explicitly instructed. Store aggregated FlowSamples only, not per-packet logs.

## What is Stored

**Aggregated FlowSamples only**. No per-packet logs by default.

### FlowSample Fields

```typescript
FlowSample {
  timestamp: number,           // Unix timestamp (ms)
  bitrate_bps: number,        // Averaged bitrate
  packets_per_sec: number,    // Packets per second
  packet_loss_pct: number,    // Packet loss percentage
  jitter_ms: number,          // RFC3550-style jitter
  severity: "ok" | "warn" | "critical"
}
```

## Option A: In-Memory Ring Buffers (Default)

**Location**: Admin API (or dedicated aggregator service)

### Design

- `map[flow_id]*RingBuffer[FlowSample]`
- Window sizes:
  - **500ms**: UI animation (real-time view)
  - **2s**: Default admin view
  - **10s**: Coarse history

### Recommended Retention

- **2s window**: ~15 minutes (450 samples)
- **10s window**: ~1 hour (360 samples)

### Pros

- Simple implementation
- Zero dependencies
- Ideal for local dev and early clusters
- Low memory footprint

### Cons

- History lost on restart
- Limited retention
- Not suitable for long-term analysis

### Implementation Notes

- Ring buffers are fixed-size circular arrays
- Oldest samples are overwritten when buffer is full
- Each flow_id has its own ring buffer
- Buffers are cleared when flow expires

## Option B: Redis TimeSeries (Optional)

**Use when**:
- Redis already exists in deployment
- Moderate retention needed (hours to days)
- Multiple Admin API instances need shared history

### Design

- Store aggregated samples only
- Use Redis TimeSeries module
- Retention policies mandatory

### Pros

- Persistent across restarts
- Shared across multiple Admin API instances
- Good for moderate retention needs

### Cons

- Requires Redis dependency
- Additional operational complexity
- Not suitable for very long retention

### Implementation Notes

- Use Redis TimeSeries keys: `traffic:flow:{flow_id}`
- Set retention policy per key
- Aggregate samples before storing (avoid high write rate)

## Option C: Prometheus (Service-Level Aggregates)

**Use for**:
- Alerting
- Capacity planning
- Long-term trends

### Rules

- **Avoid high-cardinality flow_id labels**: Do not create one metric per flow_id
- **Aggregate by service_type / room_id**: Use low-cardinality labels
- **Per-flow drill-down remains in ring buffers**: Prometheus for aggregates, ring buffers for details

### Pros

- Standard observability stack
- Good for alerting and capacity planning
- Long-term retention

### Cons

- Not suitable for per-flow detail
- High-cardinality issues if misused
- Requires Prometheus deployment

### Implementation Notes

- Metrics like: `coralie_traffic_bitrate_bps{service_type="polycore", room_id="room-1"}`
- Avoid: `coralie_traffic_bitrate_bps{flow_id="flow-abc123"}` (too high cardinality)

## Storage Selection Guidelines

### Phase 1 (v0): Ring Buffers

- Start with in-memory ring buffers
- Sufficient for local dev and small clusters
- No external dependencies

### Phase 2 (Future): Redis TimeSeries

- Add Redis TimeSeries when:
  - Redis already in deployment
  - Need persistence across restarts
  - Multiple Admin API instances

### Phase 3 (Future): Prometheus

- Add Prometheus when:
  - Need alerting
  - Need capacity planning
  - Need long-term trends

## Retention Policies

### Ring Buffers

- **500ms window**: ~5 minutes (600 samples)
- **2s window**: ~15 minutes (450 samples)
- **10s window**: ~1 hour (360 samples)

### Redis TimeSeries

- **Short-term**: 1 hour (for UI animation)
- **Medium-term**: 24 hours (for debugging)
- **Long-term**: 7 days (for trend analysis)

### Prometheus

- **Standard retention**: 15 days (configurable)
- **Long-term**: Use Thanos or similar for extended retention

## Related Documentation

- **[Traffic Flow Schema](./traffic-flow.md)** - TrafficFlow schema
- **[Traffic Taps](./traffic-taps.md)** - Where traffic is sampled (packet IO boundaries)
- **[Flow Identity](./flow-identity.md)** - Edge ID and Flow ID generation rules
- **[Control Plane README](./README.md)** - Control plane architecture
