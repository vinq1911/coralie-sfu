# Traffic Flow Schema

**Purpose**: Defines the schema for traffic flow metrics in the admin graph API.

**Scope**: Covers TrafficFlow message structure, RelationshipEdge kinds, and flow identity rules.

**If you are an AI agent**: When implementing traffic flow generation or aggregation, ensure flow_id stability and respect severity thresholds.

## Graph API Response

The `/api/v1/graph` endpoint returns:

```json
{
  "nodes": [...],
  "edges": [...],
  "flows": [...]
}
```

- **nodes[]**: Service instance nodes (from ControlDirectory)
- **edges[]**: Relationship edges between nodes
- **flows[]**: Traffic flow metrics overlay (generated from edges)

## RelationshipEdge

Represents a relationship between two nodes in the graph.

```json
{
  "edge_id": "string",
  "from_node_id": "string",
  "to_node_id": "string",
  "kind": "program_sub" | "forwards_to" | "ingest_tap" | ...,
  "metadata": {}
}
```

### Edge Kinds

- **program_sub**: EdgeRelay subscribes to PolyCore program stream
- **forwards_to**: EdgeRelay forwards to EdgePop/StreamCaster
- **ingest_tap**: EdgeGate forwards/taps to PolyCore

## TrafficFlow

Represents traffic metrics for a media relationship.

```json
{
  "flow_id": "string",
  "edge_id": "string",
  "bitrate_bps": 0,
  "pps": 0.0,
  "loss_pct": 0.0,
  "jitter_ms": 0.0,
  "severity": "ok" | "warn" | "error",
  "updated_at_unix_ms": 0
}
```

### Flow Identity

**flow_id** must be stable and deterministic:
- Generated from `edge_id` hash (e.g., `hash(edge_id)`)
- Must remain constant as long as `edge_id` is stable
- Format: `flow-{hash}` or similar

### Metrics

- **bitrate_bps**: Bitrate in bits per second (uint64)
- **pps**: Packets per second (float64)
- **loss_pct**: Packet loss percentage (0.0-100.0)
- **jitter_ms**: Jitter in milliseconds (float64)
- **severity**: Health status based on thresholds

### Severity Thresholds

Example mapping (adjust based on requirements):
- **ok**: loss < 1%, jitter < 20ms
- **warn**: loss 1-5%, jitter 20-50ms
- **error**: loss > 5%, jitter > 50ms

## Flow Generation Rules

1. **One flow per media relationship edge**: Each `RelationshipEdge` with a media kind generates one `TrafficFlow`
2. **Stable flow_id**: `flow_id = hash(edge_id)` (deterministic)
3. **Metrics vary smoothly**: Bitrate uses sin wave + noise, pps derived from bitrate
4. **Occasional spikes**: Inject "warn" severity spikes periodically

## Related Documentation

- **[Flow Identity](./flow-identity.md)** - Detailed flow_id generation rules
