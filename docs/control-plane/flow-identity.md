# Flow Identity Rules

**Purpose**: Defines how flow_id is generated and must remain stable.

**Scope**: Covers deterministic flow_id generation from edge_id.

**If you are an AI agent**: Flow IDs must be stable across refreshes. Never change flow_id for the same edge_id.

## Flow ID Generation

**Rule**: `flow_id` is deterministically generated from `edge_id` using a hash function.

### Algorithm

```go
flow_id = "flow-" + hex(sha256(edge_id)[:8])
```

This ensures:
- **Stability**: Same `edge_id` always produces same `flow_id`
- **Uniqueness**: Different `edge_id` values produce different `flow_id` values
- **Determinism**: No randomness in flow_id generation

### Example

```go
edge_id = "polycore-1->edgerelay-1:program_sub"
flow_id = "flow-a1b2c3d4"  // Stable hash of edge_id
```

## Identity Constraints

1. **One flow per edge**: Each `RelationshipEdge` with a media kind has exactly one `TrafficFlow`
2. **Stable mapping**: `edge_id -> flow_id` mapping never changes
3. **No collisions**: Hash function must avoid collisions (use SHA256 or similar)

## Related Documentation

- **[Traffic Flow Schema](./traffic-flow.md)** - Complete TrafficFlow schema
