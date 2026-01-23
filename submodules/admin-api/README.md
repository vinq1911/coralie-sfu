# Admin API

**Purpose**: Admin API service for Coralie SFU system monitoring and control.

**Scope**: Provides HTTP API for admin UI, including cluster graph visualization with nodes, edges, and traffic flow overlays.

**If you are an AI agent**: This service provides read-only monitoring endpoints. Control-plane truth comes from ControlDirectory. UI should not poll each service directly.

## Status

✅ **Functional**

- ✅ HTTP server with `/healthz` and `/api/v1/graph` endpoints
- ✅ Graph builder with pluggable sources
- ✅ ControlDirectory node source (required)
- ✅ Room ownership edge source (optional, placeholder for v0)
- ✅ Subscription edge source (optional, placeholder for v0)
- ✅ Mock graph builder fallback (DEV-ONLY)
- ✅ CORS support for localhost
- ✅ DEV-ONLY mock traffic generator for flows overlay (must remain OFF in production)

## Features

### Graph API

**GET /api/v1/graph**

Returns cluster graph visualization data:

```json
{
  "nodes": [...],
  "edges": [...],
  "flows": [...]
}
```

- **nodes[]**: Service instance nodes from ControlDirectory
- **edges[]**: Relationship edges (room ownership, program subscriptions, etc.)
- **flows[]**: Traffic flow metrics overlay (not topology)

**Note**: `flows[]` is an overlay for visualization, not part of the topology. For v0, edges may be empty if relationship sources are not yet implemented.

### Mock Traffic Generator (DEV-ONLY)

When `ADMIN_MOCK_TRAFFIC=1` is set, the service generates synthetic traffic flows for all media relationship edges (`program_sub`, `forwards_to`, `ingest_tap`). This allows the admin UI to be developed and tested without real traffic data.

**⚠️ CRITICAL**: This feature is **DEV-ONLY** and **MUST remain OFF in production**. The mock generator:
- Generates flows with smoothly varying metrics (sin wave + noise)
- Injects occasional severity spikes ("warn")
- Maintains stable flow IDs across refreshes
- Never alters `nodes[]` or `edges[]` (only populates `flows[]` overlay)

See [`docs/control-plane/traffic-flow.md`](../../docs/control-plane/traffic-flow.md) and [`docs/control-plane/flow-identity.md`](../../docs/control-plane/flow-identity.md) for traffic flow schema and identity rules.

### Architecture

The graph is built from pluggable sources:

1. **Node Sources** (required):
   - `ControlDirectorySource`: Fetches nodes from ControlDirectory `ListInstances`
   - `MockNodeSource`: DEV-ONLY fallback for local development

2. **Edge Sources** (optional):
   - `RoomOwnershipSource`: Derives edges from room ownership (placeholder for v0)
   - `SubscriptionSource`: Derives edges from program subscriptions (placeholder for v0)
   - `MockEdgeSource`: DEV-ONLY fallback for local development

### Control-Plane Truth

**Important**: Control-plane truth comes from ControlDirectory. The admin UI should:
- Query Admin API `/api/v1/graph` endpoint
- **NOT** poll each service directly
- Rely on ControlDirectory as the single source of truth for instance presence

## Configuration

### Environment Variables

- `HTTP_PORT`: HTTP server port (default: `:8090`)
- `ROOMDIRECTORY_ADDR`: RoomDirectory/ControlDirectory gRPC address (default: `localhost:9090`)
- `ADMIN_USE_MOCK_GRAPH`: Use mock graph builder (default: `false`, DEV-ONLY)
- `ADMIN_MOCK_TRAFFIC`: Enable mock traffic generator (default: `false`, **DEV-ONLY**, must remain OFF in production)
- `ADMIN_AUTH_MODE`: Authentication mode (default: `none`, options: `none`, `static_token`, `forwarded`)
- `ADMIN_AUTH_TOKEN`: Bearer token for `static_token` mode (required if `ADMIN_AUTH_MODE=static_token`)
- `CORS_ORIGINS`: Comma-separated list of allowed CORS origins (default: `http://localhost:*`)
- `RUN_WRITE_PID`: Write PID file (default: `true`)
- `LOG_LEVEL`: Log level (default: `info`)

### CORS Configuration

CORS is enabled by default for `http://localhost:*` to support local admin UI development.

To customize:
```bash
export CORS_ORIGINS="http://localhost:3000,http://localhost:8080"
```

## Authentication

The admin API supports multiple authentication modes for flexibility:

### Mode: `none` (Default)

No authentication required. Ideal for local development.

```bash
export ADMIN_AUTH_MODE=none
# Or omit (none is default)
```

### Mode: `static_token`

Requires `Authorization: Bearer <token>` header. Token is configured via `ADMIN_AUTH_TOKEN`.

```bash
export ADMIN_AUTH_MODE=static_token
export ADMIN_AUTH_TOKEN=your-secret-token-here
```

**Usage**:
```bash
curl -H "Authorization: Bearer your-secret-token-here" http://localhost:8090/api/v1/graph
```

**Note**: UI should store token in memory only (never in localStorage or cookies for security).

### Mode: `forwarded`

Trusts forwarded headers from a reverse proxy (e.g., OAuth2 proxy, nginx auth).

```bash
export ADMIN_AUTH_MODE=forwarded
```

**Expected headers**:
- `X-Auth-Request-User` or `X-Forwarded-User`: User identifier
- `X-Auth-Request-Email` or `X-Forwarded-Email`: User email (optional)
- `X-Auth-Request-Groups` or `X-Forwarded-Groups`: Comma-separated roles (optional)

**Example nginx config**:
```nginx
location /api/ {
    proxy_pass http://admin-api:8090;
    proxy_set_header X-Auth-Request-User $remote_user;
    proxy_set_header X-Auth-Request-Email $remote_user_email;
    proxy_set_header X-Auth-Request-Groups "admin,viewer";
}
```

See [`docs/control-plane/admin-auth.md`](../../docs/control-plane/admin-auth.md) for detailed authentication documentation.

## Development

### Local Development

```bash
# Use mock graph for local development (no ControlDirectory required)
export ADMIN_USE_MOCK_GRAPH=1

# Enable mock traffic for UI development (DEV-ONLY, must remain OFF in production)
export ADMIN_MOCK_TRAFFIC=1

# Auth mode: none (default, no authentication)
# export ADMIN_AUTH_MODE=none  # Optional, already default

# Run service
go run cmd/admin-api/main.go
```

### Testing with Authentication

```bash
# Test static_token mode
export ADMIN_AUTH_MODE=static_token
export ADMIN_AUTH_TOKEN=test-token-123
go run cmd/admin-api/main.go

# In another terminal:
curl -H "Authorization: Bearer test-token-123" http://localhost:8090/api/v1/graph
```

### Testing

```bash
# Run unit tests
go test ./...

# Test graph endpoint (no auth required if ADMIN_AUTH_MODE=none)
curl http://localhost:8090/api/v1/graph
```

## Related Documentation

- **[Admin Documentation](../../docs/admin.md)** - Admin UI architecture and usage
- **[Admin Authentication](../../docs/control-plane/admin-auth.md)** - Authentication modes and security guidelines
- **[Traffic Flow Schema](../../docs/control-plane/traffic-flow.md)** - TrafficFlow schema and rules
- **[Flow Identity](../../docs/control-plane/flow-identity.md)** - Flow ID generation rules
- **[Control Plane](../../docs/control-plane.md)** - ControlDirectory architecture
