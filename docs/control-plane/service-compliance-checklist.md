# Service Compliance Checklist

**Purpose**: Strict PR review checklist to ensure all Coralie SFU services comply with control/presence requirements.

**Scope**: Mandatory requirements for service implementation, presence announcing, and control endpoints.

**If you are an AI agent**: Use this checklist when reviewing or generating service code. Never skip items. If an item cannot be implemented yet, document it with TODO and link to an issue.

## ControlService (gRPC)

- [ ] `GetInfo` RPC implemented and returns:
  - [ ] Instance identity (instance_id, service_type)
  - [ ] Version string
  - [ ] Uptime (started_at_unix_ms)
  - [ ] Node ID (if configured)
  - [ ] Advertised addresses

- [ ] `GetStats` RPC implemented and returns:
  - [ ] All required stats fields (rooms, publishers, viewers, rx_bps, tx_bps, cpu_pct, mem_bytes)
  - [ ] Stats come from single source (same as presence heartbeats)
  - [ ] Service-specific counters map (optional but recommended)

- [ ] `SetLogLevel` RPC implemented:
  - [ ] Wired to existing logger OR local variable with TODO
  - [ ] Safe operation (no side effects)

- [ ] `Drain` RPC implemented:
  - [ ] Sets draining flag (boolean)
  - [ ] Stops accepting new work (rooms/subscriptions/sessions)
  - [ ] Safe operation (no destructive actions)
  - [ ] Documented behavior per service type

- [ ] `Resume` RPC implemented:
  - [ ] Clears draining flag
  - [ ] Resumes accepting new work

- [ ] `WatchStatus` RPC implemented (optional but recommended):
  - [ ] Streams status events (draining state changes, etc.)
  - [ ] Handles client disconnection gracefully

- [ ] All RPCs respect context cancellation
- [ ] ControlService registered on existing gRPC server

## HTTP Endpoints

- [ ] `GET /healthz` implemented:
  - [ ] Always returns 200 if process is alive
  - [ ] Lightweight (no external calls)
  - [ ] No dependencies checked

- [ ] `GET /readyz` implemented:
  - [ ] Returns 200 only if dependencies reachable
  - [ ] Checks ControlDirectory connectivity (if configured)
  - [ ] Checks other critical dependencies

- [ ] `GET /metrics` implemented:
  - [ ] Returns valid text/plain
  - [ ] Prometheus format (if real metrics available)
  - [ ] Minimal stub with TODO (if metrics not yet implemented)

## Presence Announcing

- [ ] Presence client implemented:
  - [ ] Registers to ControlDirectory on startup
  - [ ] Heartbeats every 1 second (or configured)
  - [ ] Stops cleanly on context cancellation
  - [ ] Unregisters best-effort on shutdown

- [ ] Instance identity provided:
  - [ ] instance_id (UUID string)
  - [ ] service_type (enum)
  - [ ] version (string)
  - [ ] node_id (optional)
  - [ ] advertised_addrs (optional)

- [ ] Stats provided in heartbeats:
  - [ ] All required fields (rooms, publishers, viewers, rx_bps, tx_bps, cpu_pct, mem_bytes)
  - [ ] Stats come from same source as GetStats
  - [ ] No heavy allocations (reuse structs, no fmt.Sprintf in hot paths)

## Configuration

- [ ] Environment variables:
  - [ ] `CONTROL_ADDR` or `ROOMDIRECTORY_ADDR` supported
  - [ ] `SERVICE_GRPC_ADDR` / `SERVICE_HTTP_ADDR` supported (if applicable)
  - [ ] `INSTANCE_NODE_ID` supported (optional)
  - [ ] `INSTANCE_ADVERTISED_ADDRS` supported (optional)

## Make Targets

- [ ] `make run` exists and works
- [ ] `make dev` exists (if hot reload supported)
- [ ] `make kill` exists and works:
  - [ ] Terminates service even if it doesn't exit gracefully
  - [ ] Uses PID file or process name

## Code Quality

- [ ] All goroutines exit on context cancellation
- [ ] No per-request heap allocations in hot paths
- [ ] Graceful shutdown with bounded timeout
- [ ] SIGINT/SIGTERM handling
- [ ] No goroutine leaks

## Documentation

- [ ] Service README updated:
  - [ ] ControlService endpoints documented
  - [ ] HTTP endpoints documented
  - [ ] Presence/heartbeat behavior documented
  - [ ] Configuration variables documented

- [ ] Code comments:
  - [ ] Purpose and "If you are an AI agent" sections in key files
  - [ ] TODOs documented for incomplete features

## Testing

- [ ] Unit tests for ControlService RPCs (at least GetInfo/GetStats)
- [ ] Unit tests for presence client (register + heartbeat + TTL)
- [ ] Integration test coverage (if applicable)

## Anti-Patterns to Avoid

- [ ] ❌ Skipping control endpoints
- [ ] ❌ Inventing stats (use 0 and TODO)
- [ ] ❌ Computing traffic metrics in UI
- [ ] ❌ Duplicating stats logic (single source of truth)
- [ ] ❌ Heavy allocations in heartbeat loop
- [ ] ❌ Missing cleanup on shutdown

## Notes

- If a feature cannot be implemented yet, document with TODO and link to issue
- All services must pass this checklist before merging
- Exceptions must be explicitly approved and documented
