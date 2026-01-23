# Failure Simulation Playbook

**Purpose**: Provides reproducible steps to validate failure scenarios in Coralie SFU, including instance TTL expiry, epoch flips, EdgeRelay resubscribe behavior, and admin graph updates.

**Scope**: Manual testing scenarios for operator validation. Does not implement new failure logic; uses existing kill/restart tools and dev setups.

**If you are an AI agent**: Keep steps reproducible and exact. Update expected results when behavior changes. Do not implement new failure logic; use existing tools (`make kill`, docker network controls, etc.).

## Overview

This playbook validates:
- Instance TTL expiry in ControlDirectory
- Epoch increments on owner failure
- EdgeRelay resubscribe behavior
- Admin graph updates (nodes, edges, flows)
- Traffic overlay shifts (when mock traffic enabled)

**Prerequisites**:
- All services built and runnable
- `make kill` works for all services
- Admin UI accessible at `http://localhost:3000` (or configured port)
- Admin API accessible at `http://localhost:8090`
- ControlDirectory (RoomDirectory) accessible at `localhost:9090`

## Scenario A — PolyCore Crash (Owner Dies)

**Goal**: Validate that when a room owner (PolyCore) crashes, the system correctly increments epochs, expires the instance, and triggers EdgeRelay resubscription.

### Setup

1. Start all services:
   ```bash
   # Terminal 1: RoomDirectory
   cd submodules/roomdirectory && make run

   # Terminal 2: PolyCore A (owner)
   cd submodules/polycore
   export ROOM_ID=room-42
   export OWNER_ID=polycore-a
   make run

   # Terminal 3: EdgeRelay
   cd submodules/edgerelay
   export ROOMDIRECTORY_ADDR=localhost:9090
   export POLYCORE_ADDR=localhost:9092
   make run

   # Terminal 4: EdgePop (optional, for viewer simulation)
   cd submodules/edgepop && make run

   # Terminal 5: Admin API
   cd submodules/admin-api
   export ADMIN_MOCK_TRAFFIC=1  # Enable mock traffic for visualization
   make run

   # Terminal 6: Admin UI
   cd submodules/admin-ui && npm run dev
   ```

2. Verify initial state:
   - Open Admin UI: `http://localhost:3000`
   - Verify PolyCore A appears in graph
   - Verify room-42 ownership edge exists (if room ownership source implemented)
   - Verify program subscription edge exists (PolyCore → EdgeRelay)
   - Verify traffic flows exist (if mock traffic enabled)

3. Check current epoch:
   ```bash
   # Query RoomDirectory for room-42
   grpcurl -plaintext localhost:9090 coralie.sfu.v1.RoomDirectory/ResolveRoom \
     -d '{"room_id": "room-42"}'
   ```
   Note the `epoch` value (e.g., `epoch: 5`).

### Failure Injection

4. Kill PolyCore A:
   ```bash
   # In Terminal 2 (PolyCore A)
   # Press Ctrl+C, or:
   cd submodules/polycore && make kill
   
   # Or force kill if needed:
   # pkill -9 -f "polycore.*room-42"
   ```

### Expected Results

5. **Instance TTL Expiry** (within 4 seconds):
   - Query ControlDirectory:
     ```bash
     grpcurl -plaintext localhost:9090 coralie.sfu.v1.ControlDirectory/ListInstances
     ```
   - PolyCore A should disappear from instance list after TTL expires (default: 4s)
   - Admin UI graph should update: PolyCore A node becomes stale/gray, then disappears

6. **Epoch Increment** (when new owner takes over):
   - Start PolyCore B (or restart PolyCore A):
     ```bash
     # Terminal 2: New PolyCore
     cd submodules/polycore
     export ROOM_ID=room-42
     export OWNER_ID=polycore-b  # Different owner ID
     make run
     ```
   - Query RoomDirectory again:
     ```bash
     grpcurl -plaintext localhost:9090 coralie.sfu.v1.RoomDirectory/ResolveRoom \
       -d '{"room_id": "room-42"}'
     ```
   - **Expected**: `epoch` value should be incremented (e.g., `epoch: 6`)

7. **EdgeRelay Resubscription**:
   - Check EdgeRelay logs (Terminal 3):
     - Should show epoch change detection
     - Should show resubscription to new PolyCore owner
     - Should show old flow dropped and new flow registered
   - Verify in Admin UI:
     - Program subscription edge should update (new epoch in metadata)
     - Old traffic flows should disappear
     - New traffic flows should appear (if mock traffic enabled)

8. **Admin Graph Updates**:
   - Admin UI should show:
     - PolyCore A node removed (after TTL expiry)
     - PolyCore B node added (if new instance started)
     - Ownership edge updated (new owner, new epoch)
     - Subscription edge updated (new epoch)
     - Traffic flows updated (old flows gone, new flows appear)

### Validation

- ✅ No publishers receive program stream (interactive vs program invariant)
- ✅ EdgeRelay resubscribes cleanly (no goroutine leaks)
- ✅ Admin graph updates reflect reality
- ✅ Traffic flows reflect epoch change (if mock traffic enabled)

## Scenario B — EdgeRelay Failure

**Goal**: Validate that EdgeRelay failure is detected, viewers lose program temporarily, and on restart EdgeRelay resubscribes correctly.

### Setup

1. Start services (same as Scenario A, steps 1-2).

2. Verify EdgeRelay is forwarding:
   - Check EdgeRelay logs for active flows
   - Verify traffic flows exist in Admin UI (PolyCore → EdgeRelay → EdgePop)

### Failure Injection

3. Kill EdgeRelay:
   ```bash
   # In Terminal 3 (EdgeRelay)
   cd submodules/edgerelay && make kill
   ```

### Expected Results

4. **Instance Expiry**:
   - EdgeRelay should disappear from ControlDirectory after TTL (4s)
   - Admin UI should show EdgeRelay node as stale, then removed

5. **Viewer Impact**:
   - Viewers (EdgePop) should lose program stream
   - No new RTP packets should arrive at EdgePop
   - (Note: In v0, EdgePop may not have retry logic; this is expected)

6. **Traffic Flow Updates**:
   - Admin UI should show:
     - EdgeRelay → EdgePop flow disappears
     - PolyCore → EdgeRelay flow disappears (if EdgeRelay is downstream)

### Recovery

7. Restart EdgeRelay:
   ```bash
   # Terminal 3: Restart EdgeRelay
   cd submodules/edgerelay
   export ROOMDIRECTORY_ADDR=localhost:9090
   export POLYCORE_ADDR=localhost:9092
   make run
   ```

8. **Expected Recovery**:
   - EdgeRelay should register with ControlDirectory
   - EdgeRelay should resolve room owner and resubscribe
   - EdgeRelay should register flows with UDP forwarder
   - Admin UI should show:
     - EdgeRelay node reappears
     - Subscription edge restored
     - Traffic flows restored (if mock traffic enabled)

### Validation

- ✅ EdgeRelay resubscribes on restart
- ✅ No goroutine leaks (EdgeRelay exits cleanly)
- ✅ Traffic flows resume correctly
- ✅ Admin graph reflects recovery

## Scenario C — Network Partition Simulation (Dev)

**Goal**: Validate behavior when network connectivity is disrupted between services.

**Note**: This scenario is simplified for local dev. In production, use proper network partition tools (iptables, docker network controls) with caution.

### Setup

1. Start all services (same as Scenario A, steps 1-2).

2. Identify network connections:
   - EdgeRelay → RoomDirectory (gRPC, port 9090)
   - EdgeRelay → PolyCore (gRPC, port 9092)
   - EdgeRelay → PolyCore (UDP, RTP forwarding)

### Partition Simulation

3. **Option A: Block gRPC to RoomDirectory** (simulates partition):
   ```bash
   # On macOS/Linux, use pfctl or iptables (requires root)
   # Example (macOS, requires sudo):
   # sudo pfctl -f /dev/stdin <<EOF
   # block out quick proto tcp from any to localhost port 9090
   # EOF
   
   # Or use Docker network controls if using docker-compose:
   # docker network disconnect <network> <container>
   ```

   **Expected**:
   - EdgeRelay cannot resolve room owner
   - EdgeRelay may retry or mark as unavailable
   - Admin graph may show EdgeRelay as degraded

4. **Option B: Block UDP to PolyCore** (simulates media partition):
   ```bash
   # Similar to Option A, but block UDP port used for RTP
   # Example (macOS):
   # sudo pfctl -f /dev/stdin <<EOF
   # block out quick proto udp from any to localhost port <polycore_udp_port>
   # EOF
   ```

   **Expected**:
   - EdgeRelay cannot receive RTP from PolyCore
   - Traffic flows show zero bitrate or errors
   - EdgePop receives no packets

5. **Recovery**:
   ```bash
   # Remove partition rules
   # macOS:
   # sudo pfctl -F all
   
   # Docker:
   # docker network connect <network> <container>
   ```

   **Expected**:
   - Services reconnect automatically
   - Flows resume
   - Admin graph updates

### Validation

- ✅ Services handle partition gracefully (no panics)
- ✅ Services recover when partition ends
- ✅ Admin graph reflects partition state
- ✅ No goroutine leaks during partition

## Validation Checklist

Use this checklist for all scenarios:

### Instance TTL Expiry
- [ ] Stale instances disappear from ControlDirectory after TTL (default: 4s)
- [ ] Admin UI updates to reflect instance removal
- [ ] No goroutine leaks when instances expire

### Epoch Management
- [ ] Epoch increments when owner changes
- [ ] Epoch is stable when same owner renews lease
- [ ] EdgeRelay detects epoch change
- [ ] Old epoch flows are dropped, new epoch flows created

### EdgeRelay Resubscription
- [ ] EdgeRelay resubscribes on epoch change
- [ ] EdgeRelay resubscribes on restart
- [ ] UDP forwarder registers new flows correctly
- [ ] No duplicate subscriptions

### Admin Graph Updates
- [ ] Nodes update when instances expire/appear
- [ ] Edges update when relationships change
- [ ] Flows update when epoch changes (if mock traffic enabled)
- [ ] Graph is consistent with ControlDirectory state

### Invariants
- [ ] **No publishers receive program stream** (interactive vs program invariant)
- [ ] **No goroutine leaks** (services exit cleanly, `make kill` works)
- [ ] **Readiness endpoints behave correctly** (`/readyz` reflects dependency state)

### Traffic Overlay (if mock traffic enabled)
- [ ] Flows appear for media relationship edges only
- [ ] Flow IDs are stable across refreshes
- [ ] Flows disappear when edges are removed
- [ ] Flows update when epoch changes

## Troubleshooting

### Services don't exit cleanly
- Check for goroutine leaks: `go tool pprof http://localhost:8081/debug/pprof/goroutine`
- Verify `make kill` sends SIGTERM, then SIGKILL if needed
- Check for hanging gRPC connections

### Admin graph doesn't update
- Verify Admin API is polling ControlDirectory
- Check CORS settings if Admin UI can't fetch
- Verify `ADMIN_MOCK_TRAFFIC=1` if expecting flows

### Epoch doesn't increment
- Verify PolyCore actually crashed (check logs)
- Verify new owner has different `OWNER_ID`
- Check RoomDirectory lease expiry logic

### EdgeRelay doesn't resubscribe
- Check EdgeRelay logs for epoch change detection
- Verify `WatchRoom` stream is working
- Check for network connectivity issues

## Related Documentation

- **[Integration Testing](../testing-integration.md)** - Automated integration tests
- **[Control Plane README](../control-plane/README.md)** - ControlDirectory and presence architecture
- **[Traffic Flow Schema](../control-plane/traffic-flow.md)** - Traffic flow overlay model
- **[Flow Identity](../control-plane/flow-identity.md)** - Flow ID generation rules
