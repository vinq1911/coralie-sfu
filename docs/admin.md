# Admin UI and API

**Purpose**: Documents the admin UI architecture and Admin API for Coralie SFU system monitoring.

**Scope**: Covers Admin API endpoints, graph visualization, and best practices for admin UI development.

**If you are an AI agent**: Admin API is read-only. Control-plane truth comes from ControlDirectory. UI should query Admin API, not poll services directly.

## Overview

The Coralie SFU admin system consists of:

1. **Admin API**: HTTP service providing cluster graph and monitoring endpoints
2. **Admin UI**: Frontend application for visualizing cluster state and traffic flows

## Admin API

### Endpoints

#### GET /api/v1/graph

Returns cluster graph visualization data:

```json
{
  "nodes": [
    {
      "id": "polycore-1",
      "service_type": "polycore",
      "version": "0.1.0",
      "addresses": ["localhost:9092"],
      "node_id": "node-1",
      "capabilities": {}
    }
  ],
  "edges": [
    {
      "id": "edge-program-sub-1",
      "from_node_id": "edgerelay-1",
      "to_node_id": "polycore-1",
      "kind": "program_sub",
      "metadata": {
        "room_id": "room-1"
      }
    }
  ],
  "flows": []
}
```

**Response Fields**:
- **nodes[]**: Service instance nodes from ControlDirectory
- **edges[]**: Relationship edges (room ownership, program subscriptions, etc.)
- **flows[]**: TrafficFlow[] overlay (may be empty or omitted)

**Rules**:
- `flows[]` may be omitted or empty
- UI must tolerate absence of flows
- UI must not synthesize flows
- `flows[]` is an overlay for visualization purposes, not part of the topology

See [`docs/control-plane/traffic-flow.md`](./control-plane/traffic-flow.md) for the TrafficFlow schema.

### Graph Builder Architecture

The Admin API uses a pluggable graph builder with multiple sources:

1. **Node Sources**:
   - `ControlDirectorySource`: Fetches nodes from ControlDirectory `ListInstances` (required)
   - `MockNodeSource`: DEV-ONLY fallback for local development

2. **Edge Sources**:
   - `RoomOwnershipSource`: Derives edges from room ownership (optional, placeholder for v0)
   - `SubscriptionSource`: Derives edges from program subscriptions (optional, placeholder for v0)
   - `MockEdgeSource`: DEV-ONLY fallback for local development

### Control-Plane Truth

**Critical**: Control-plane truth comes from **ControlDirectory**. The admin UI must:

- ✅ Query Admin API `/api/v1/graph` endpoint
- ✅ Rely on ControlDirectory as the single source of truth for instance presence
- ❌ **NOT** poll each service directly (EdgeGate, PolyCore, etc.)
- ❌ **NOT** bypass Admin API to query services individually

**Rationale**:
- ControlDirectory maintains authoritative instance registry
- Admin API aggregates and presents data consistently
- Direct service polling creates inconsistency and increases load

### Graph Output Stability

Graph output is **stable and deterministic**:
- Nodes are sorted by ID
- Edges are sorted by ID
- Same input produces same output (for testing and caching)

## Admin UI Development

### Best Practices

1. **Use Admin API**: Always query Admin API, never poll services directly
2. **Polling Interval**: Poll `/api/v1/graph` at reasonable intervals (e.g., 2-5 seconds)
3. **Error Handling**: Handle Admin API errors gracefully; missing edges are acceptable for v0
4. **CORS**: Admin API supports CORS for `http://localhost:*` by default

### Local Development

For local development without a running cluster:

```bash
# Enable mock graph builder
export ADMIN_USE_MOCK_GRAPH=1

# Enable mock traffic generator
export ADMIN_MOCK_TRAFFIC=1

# Start Admin API
cd submodules/admin-api
go run cmd/admin-api/main.go
```

The mock graph builder provides:
- Sample nodes (polycore, edgerelay, edgepop, edgegate)
- Sample edges (room ownership, program subscriptions, forwards)
- Mock traffic flows (if `ADMIN_MOCK_TRAFFIC=1`)

### CORS Configuration

Admin API allows CORS for localhost by default. To customize:

```bash
export CORS_ORIGINS="http://localhost:3000,http://localhost:8080"
```

## Future Enhancements

### Edge Sources (v0 Placeholders)

Currently, edge sources return empty arrays. Future implementations will:

1. **RoomOwnershipSource**:
   - Query RoomDirectory for active rooms
   - Create edges: `owner_node -> room` (kind: `room_ownership`)

2. **SubscriptionSource**:
   - Query EdgeRelay for active subscriptions (via gRPC or HTTP `/debug/subscriptions`)
   - Create edges: `edgerelay_node -> polycore_node` (kind: `program_sub`)

### Traffic Flow Overlay

The `flows[]` array is currently empty. Future implementation will:
- Populate flows from real traffic metrics
- Support mock traffic generator for development (DEV-ONLY)
- See [`docs/control-plane/traffic-flow.md`](./control-plane/traffic-flow.md) for schema

## Related Documentation

- **[Admin API README](../submodules/admin-api/README.md)** - Admin API service documentation
- **[Control Plane](./control-plane.md)** - ControlDirectory architecture
- **[Traffic Flow Schema](./control-plane/traffic-flow.md)** - TrafficFlow schema
- **[Flow Identity](./control-plane/flow-identity.md)** - Flow ID generation
