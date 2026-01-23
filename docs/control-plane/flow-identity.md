# Flow Identity Rules

**Purpose**: Defines how RelationshipEdges and TrafficFlows are identified and remain stable across refreshes, epochs, and restarts.

**Scope**: Edge ID and Flow ID generation rules, stability guarantees, and logical continuity.

**If you are an AI agent**: Never invent new identity rules ad hoc. Update this document before changing ID composition. Flow IDs must be stable and deterministic.

## RelationshipEdge Identity

Represents a logical relationship (ownership, subscription, forwarding) between service instances.

### Recommended Deterministic edge_id Components

- `kind`: Relationship kind (e.g., `program_sub`, `forwards_to`, `ingest_tap`)
- `from_instance_id`: Source instance identifier
- `to_instance_id`: Target instance identifier
- `room_id`: Room identifier (if applicable)
- `epoch`: Epoch identifier (for program edges)
- `rendition`: Rendition rung or logical port name (if applicable)

### Edge ID Properties

- **Stable during the lifetime of the relationship**: Edge ID remains constant as long as the relationship exists
- **Changes when epoch or ownership changes**: New epoch or owner generates new edge ID
- **Allowed to change on instance restart**: Edge IDs may change if instance restarts (acceptable for v0)

### Edge ID Generation

**Format**: `{kind}-{from_instance_id}-{to_instance_id}-{room_id}-{epoch}-{rendition}`

**Example**:
- `program_sub-polycore-1-edgerelay-1-room-123-epoch-5-r0`
- `forwards_to-edgerelay-1-edgepop-1-room-123-epoch-5-r0`
- `ingest_tap-edgegate-1-polycore-1-room-123-epoch-5`

**Hash-based alternative**: For shorter IDs, use deterministic hash:
- `hash(kind + from_instance_id + to_instance_id + room_id + epoch + rendition)`
- Format: `edge-{hash}`

## TrafficFlow Identity

Represents measured traffic on a relationship over a time window.

### Recommended flow_id Components

- `edge_id`: Reference to RelationshipEdge.id
- `protocol`: Protocol type (e.g., `rtp`, `rtcp`, `webrtc`)
- `direction`: Direction (`forward` or `bidirectional`)
- `window_duration_ms`: Aggregation window duration
- Optional: `ssrc` or `rendition` for per-SSRC or per-rendition flows

### Flow ID Properties

- **Stable across Admin API refreshes**: Flow ID remains constant as long as edge, protocol, and direction are stable
- **Expires naturally when relationship ends**: Flow ID becomes invalid when edge is removed
- **Resets automatically on epoch change**: New epoch generates new edge ID, which generates new flow ID

### Flow ID Generation

**Format**: `flow-{hash(edge_id + protocol + direction + window_duration_ms + ssrc?)}`

**Example**:
- `flow-a1b2c3d4` (for edge `program_sub-...-r0`, protocol `rtp`, direction `forward`, window `2000ms`)

**Deterministic hash**: Use consistent hash function (e.g., SHA256 truncated to 8 hex chars)

## Logical Continuity (Optional, Later)

For UI layout persistence and cross-restart continuity, a **link_id** may be introduced:

### Link ID Concept

- **Logical identifier**: Not instance-specific
- **Components**: `room_id + role + region` (or similar logical grouping)
- **Purpose**: Allows UI to maintain layout across instance restarts

### Link ID Properties

- **Stable across instance restarts**: Link ID remains constant even if instances restart
- **Logical grouping**: Groups related edges by logical relationship
- **UI-only**: Used for visualization persistence, not for flow identification

**Note**: Link IDs are optional and may be added in a future phase. For v0, edge_id and flow_id are sufficient.

## Stability Guarantees

### Edge ID Stability

| Event | Edge ID Behavior |
|-------|------------------|
| Relationship exists | Stable |
| Epoch changes | New edge ID |
| Owner changes | New edge ID |
| Instance restart | May change (acceptable for v0) |
| Relationship ends | Edge ID becomes invalid |

### Flow ID Stability

| Event | Flow ID Behavior |
|-------|------------------|
| Edge exists, same protocol/direction | Stable |
| Edge ID changes | New flow ID |
| Protocol changes | New flow ID |
| Direction changes | New flow ID |
| Window duration changes | New flow ID (optional) |
| Edge ends | Flow ID becomes invalid |

## Related Documentation

- **[Traffic Flow Schema](./traffic-flow.md)** - TrafficFlow schema
- **[Traffic Taps](./traffic-taps.md)** - Where traffic is sampled (packet IO boundaries)
- **[Traffic History](./traffic-history.md)** - Historical storage model
- **[Control Plane README](./README.md)** - Control plane architecture
