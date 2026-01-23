# Integration Testing

**Purpose**: End-to-end integration tests for Coralie SFU control plane and admin stack.

**Scope**: Validates instance registry, presence announcing, and admin API graph endpoint.

**If you are an AI agent**: Keep tests reliable and deterministic. Use timeouts (2-5s). Ensure cleanup and no goroutine leaks.

## Overview

Integration tests validate the complete admin stack:

1. **Instance Registry TTL**: RoomDirectory instance registry with TTL expiry
2. **Presence Announcing**: Services register and heartbeat to ControlDirectory
3. **Admin Graph API**: Admin API returns registered instances in graph response

## Running Tests

### Prerequisites

- Go 1.25+
- All service submodules must be built (dependencies resolved)

### Command

```bash
# From workdir root
cd hack/integration
go test -v -timeout 30s

# Run specific test
go test -v -timeout 30s -run TestInstanceRegistryTTL
go test -v -timeout 30s -run TestAdminGraphIncludesInstances
go test -v -timeout 30s -run TestWatchInstances
```

### Test Structure

Tests spin up in-process servers:
- **RoomDirectory**: gRPC server for ControlDirectory
- **Presence Clients**: Real presence clients from service packages
- **Admin API**: HTTP server with ControlDirectory source

All servers use random free ports to avoid conflicts.

## Test Cases

### TestInstanceRegistryTTL

Validates instance registry TTL and expiry:

1. Registers an instance via presence client
2. Verifies instance appears in ControlDirectory `ListInstances`
3. Stops heartbeats (closes client)
4. Waits for TTL expiry (4s + buffer)
5. Verifies instance is removed from registry

**Timeout**: 5 seconds

### TestAdminGraphIncludesInstances

Validates admin API graph endpoint includes registered instances:

1. Registers two instances (polycore, edgerelay)
2. Calls admin API `/api/v1/graph` endpoint
3. Verifies graph nodes include both instances
4. Verifies service types are correct
5. Verifies graph is stable (sorted, consistent)

**Timeout**: 10 seconds

### TestWatchInstances

Sanity test for instance watch events:

1. Starts `WatchInstances` stream
2. Registers an instance
3. Attempts to receive upsert event
4. Closes client to trigger delete event

**Timeout**: 5 seconds

**Note**: This is a sanity test. Event delivery timing may vary.

## Test Reliability

- **Timeouts**: All operations use bounded timeouts (2-5s)
- **Cleanup**: All resources are cleaned up (servers, clients, temp files)
- **Ports**: Random free ports prevent conflicts
- **Deterministic**: Tests use fixed TTLs and wait times

## Troubleshooting

### Port conflicts

If tests fail with "address already in use":
- Ensure no other services are running on test ports
- Tests use random ports, so conflicts should be rare

### Timeout failures

If tests timeout:
- Check that all service submodules are built
- Verify proto generation is up to date
- Increase timeout if needed (default 30s for entire suite)

### Missing dependencies

If `go mod tidy` fails:
- Ensure all submodules are initialized
- Check that `replace` directives in `go.mod` point to correct paths

## Related Documentation

- **[Admin API README](../submodules/admin-api/README.md)** - Admin API service
- **[Control Plane Documentation](./control-plane.md)** - Instance registry model
- **[Presence Client](../submodules/polycore/internal/presence/)** - Presence client implementation
- **[Failure Simulation Playbook](../ops/failure-simulation.md)** - Manual failure scenario validation
