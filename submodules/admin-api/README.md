# Admin API

**Purpose**: Admin API service for Coralie SFU system monitoring and control.

**Scope**: Provides HTTP API for admin UI, including graph visualization with traffic flow metrics.

**If you are an AI agent**: This service provides monitoring endpoints. Mock traffic generator is DEV-ONLY and must remain disabled in production.

## Status

🚧 **In Development**

- ✅ HTTP server with `/healthz` and `/api/v1/graph` endpoints
- ✅ DEV-ONLY mock traffic generator for flows overlay
- ⏳ Real nodes/edges fetching from ControlDirectory (TODO)
- ⏳ Authentication/authorization (TODO)

## Features

### Graph API

**GET /api/v1/graph**

Returns graph visualization data:

```json
{
  "nodes": [...],
  "edges": [...],
  "flows": [...]
}
```

- **nodes[]**: Service instance nodes (from ControlDirectory)
- **edges[]**: Relationship edges between nodes
- **flows[]**: Traffic flow metrics overlay

### Mock Traffic Generator (DEV-ONLY)

**⚠️ WARNING: This feature is DEV-ONLY and must remain OFF in production.**

The mock traffic generator populates `flows[]` with synthetic traffic metrics for admin UI development and testing.

**Enable**: Set `ADMIN_MOCK_TRAFFIC=1` environment variable.

**Behavior**:
- Generates flows for media relationship edges (`program_sub`, `forwards_to`, `ingest_tap`)
- Metrics vary smoothly over time (sin wave + noise)
- Occasional severity spikes (warn/error)
- Flow IDs are stable and deterministic

**⚠️ Security**: Never enable `ADMIN_MOCK_TRAFFIC=1` in production environments. This is strictly for local development and testing.

## Configuration

### Environment Variables

- `HTTP_PORT`: HTTP server port (default: `:8090`)
- `ADMIN_MOCK_TRAFFIC`: Enable mock traffic generator (default: `false`, DEV-ONLY)
- `ROOMDIRECTORY_ADDR`: RoomDirectory gRPC address (default: `localhost:9090`)
- `RUN_WRITE_PID`: Write PID file (default: `true`)
- `LOG_LEVEL`: Log level (default: `info`)

## Development

### Local Development

```bash
# Enable mock traffic for UI development
export ADMIN_MOCK_TRAFFIC=1

# Run service
go run cmd/admin-api/main.go
```

### Testing

```bash
# Run unit tests
go test ./...

# Test graph endpoint
curl http://localhost:8090/api/v1/graph
```

## Related Documentation

- **[Traffic Flow Schema](../../docs/control-plane/traffic-flow.md)** - TrafficFlow schema and rules
- **[Flow Identity](../../docs/control-plane/flow-identity.md)** - Flow ID generation rules
