# Coralie SFU System Invariants

**Purpose**: Documents invariants that must always hold in the Coralie SFU system. These will be enforced via tests, lints, and runtime assertions in future phases.

**Scope**: Covers media routing, control plane, lifecycle, and performance invariants.

**If you are an AI agent**: These invariants are non-negotiable. Never weaken them without explicit approval. When changing semantics, update this document and related checklists.

## Overview

System invariants are properties that must always hold true. Violations indicate architectural drift or bugs. This document lists invariants that will be enforced programmatically in future phases.

## Media Routing Invariants (Must)

These invariants prevent routing mistakes that cause echo, latency, or architectural violations.

### INV-1: Publisher Never Subscribes to Program Stream

**Invariant**: A publisher (interactive participant) must never subscribe to or receive the PolyCore program stream.

**Rationale**: Program stream includes compositing delay (100-500ms) and contains all publishers, causing echo and self-video issues.

**Enforcement** (future):
- Unit tests: Verify EdgeGate does not call `SubscribeProgram` on PolyCore
- Integration tests: Verify publishers receive only peer streams
- Runtime assert: Check in EdgeGate that program stream is never forwarded to publishers
- CI check: Grep for forbidden patterns (e.g., `edgeGate.SubscribeProgram`)

### INV-2: Viewer Never Receives Peer Streams from EdgeGate

**Invariant**: A viewer (receive-only participant) must never receive peer streams from EdgeGate.

**Rationale**: Viewers should receive only the program stream via EdgePop. Peer streams are for interactive participants only.

**Enforcement** (future):
- Unit tests: Verify EdgePop does not forward peer streams
- Integration tests: Verify viewers receive only program stream
- Runtime assert: Check in EdgePop that peer streams are never forwarded to viewers

### INV-3: EdgePop Serves Program Only

**Invariant**: EdgePop must only serve the PolyCore program stream to viewers. It must not serve peer streams or accept publisher connections.

**Rationale**: EdgePop is designed for large-scale program distribution. Peer streams are handled by EdgeGate.

**Enforcement** (future):
- Unit tests: Verify EdgePop only subscribes to program stream
- Integration tests: Verify EdgePop rejects publisher connections
- Runtime assert: Check EdgePop connection type (viewer only)

### INV-4: EdgeGate Serves Interactive Peer Streams Only

**Invariant**: EdgeGate must only serve interactive peer streams to publishers. It must not serve program stream or accept viewer connections.

**Rationale**: EdgeGate is designed for low-latency interactive SFU fanout. Program stream is handled by EdgePop.

**Enforcement** (future):
- Unit tests: Verify EdgeGate does not subscribe to program stream
- Integration tests: Verify EdgeGate rejects viewer connections
- Runtime assert: Check EdgeGate connection type (publisher only)

### INV-5: Self-Stream Never Forwarded Back (Unless Debug Mode)

**Invariant**: A participant's own stream must never be forwarded back to them, unless explicitly requested as a debug mode.

**Rationale**: Prevents echo and self-video issues. Debug mode may be enabled for testing.

**Enforcement** (future):
- Unit tests: Verify SFU fanout excludes self-stream
- Integration tests: Verify no echo in publisher audio
- Runtime assert: Check that self-SSRC is filtered in fanout logic

## Control Plane Invariants

These invariants ensure correct epoch and lease management.

### INV-6: One Room Owned by Exactly One PolyCore

**Invariant**: At any given time, a room is owned by exactly one PolyCore instance (enforced via epoch fencing).

**Rationale**: Prevents split-brain scenarios and ensures program stream consistency.

**Enforcement** (future):
- Unit tests: Verify RoomDirectory lease exclusivity
- Integration tests: Verify only one PolyCore can acquire lease
- Runtime assert: Check that lease acquisition fails if another owner exists

### INV-7: Epoch Changes Invalidate Program Subscriptions

**Invariant**: When epoch changes, all program subscriptions with the old epoch must be invalidated and require resubscription with keyframe request.

**Rationale**: Ensures viewers receive program from current owner only. Prevents stale stream delivery.

**Enforcement** (future):
- Unit tests: Verify EdgeRelay drops old epoch subscriptions
- Integration tests: Verify resubscription on epoch change
- Runtime assert: Check that old epoch packets are dropped

### INV-8: EdgeRelay Drops Packets for Stale Epochs

**Invariant**: EdgeRelay must drop RTP/RTCP packets that belong to stale (invalidated) epochs.

**Rationale**: Prevents delivery of stale program streams to viewers.

**Enforcement** (future):
- Unit tests: Verify epoch validation in packet forwarding
- Integration tests: Verify stale packets are dropped
- Runtime assert: Check epoch validation before packet forwarding

## Lifecycle Invariants

These invariants ensure correct service lifecycle and resource cleanup.

### INV-9: All Services Respect Root Context Cancellation

**Invariant**: All services must respect root `context.Context` cancellation and exit cleanly on SIGINT/SIGTERM.

**Rationale**: Ensures graceful shutdown and prevents resource leaks.

**Enforcement** (future):
- Unit tests: Verify context cancellation stops all goroutines
- Integration tests: Verify clean shutdown on SIGTERM
- Runtime assert: Check that all goroutines exit on `ctx.Done()`

### INV-10: No Goroutine Leaks

**Invariant**: All goroutines must have a clear exit path via `ctx.Done()` or explicit cancellation. No goroutines should run indefinitely.

**Rationale**: Prevents resource exhaustion and memory leaks.

**Enforcement** (future):
- Unit tests: Verify all loops check `ctx.Done()`
- Integration tests: Verify no goroutine leaks after shutdown
- pprof checks: Monitor goroutine count in tests

### INV-11: "make kill" Always Terminates Local Processes

**Invariant**: The `make kill` target must always successfully terminate local service processes.

**Rationale**: Ensures clean process management and prevents orphaned processes.

**Enforcement** (future):
- Integration tests: Verify `make kill` terminates all services
- CI checks: Verify PID file cleanup

## Performance Invariants (Initial)

These invariants ensure performance characteristics are maintained.

### INV-12: No Per-Packet Heap Allocations in Hot RTP Forwarding Loops

**Invariant**: Hot RTP forwarding loops (EdgeRelay, EdgePop) must avoid per-packet heap allocations where feasible.

**Rationale**: Prevents GC pressure and maintains low latency.

**Enforcement** (future):
- Unit tests: Verify buffer reuse in forwarding loops
- pprof regression checks: Monitor `allocs/op` in hot paths
- Benchmark tests: Ensure allocation counts remain stable

### INV-13: Buffers Reused; Avoid fmt.Sprintf in Hot Paths

**Invariant**: Hot paths must reuse buffers and avoid `fmt.Sprintf` or other allocation-heavy operations.

**Rationale**: Reduces GC pressure and improves performance.

**Enforcement** (future):
- Code review: Check for `fmt.Sprintf` in hot paths
- pprof checks: Monitor allocations in hot paths
- Benchmark tests: Ensure allocation counts remain stable

## Traffic Invariants

These invariants ensure traffic visualization semantics are correct and prevent architectural drift.

### INV-14: Traffic is an Overlay, Not Topology

**Invariant**: Traffic flows are overlays on topology, not topology themselves. Nodes and relationships exist independently of traffic.

**Rationale**: Topology (nodes, edges) represents service relationships. Traffic metrics are ephemeral and time-windowed.

**Enforcement** (future):
- Unit tests: Verify graph API returns nodes/edges even when flows are empty
- Integration tests: Verify UI renders graph without flows
- Code review: Check that topology logic does not depend on traffic presence

### INV-15: All Traffic Metrics Originate Server-Side

**Invariant**: All traffic metrics (bitrate, loss, jitter, etc.) must originate server-side (Admin API or services). UI must never compute or sample traffic metrics.

**Rationale**: Ensures consistency, scalability, and single source of truth for metrics.

**Enforcement** (future):
- Code review: Check UI code for traffic computation (grep for bitrate, loss, jitter calculations)
- Integration tests: Verify UI only renders flows from API
- CI check: Grep for forbidden patterns in UI code (e.g., `bitrate =`, `loss =`)

### INV-16: UI Never Aggregates Traffic Metrics

**Invariant**: UI must never aggregate traffic metrics across polls or time windows. UI must only render `flows[]` provided by Admin API.

**Rationale**: Aggregation must happen server-side to ensure consistency and correctness.

**Enforcement** (future):
- Code review: Check UI code for aggregation logic
- Integration tests: Verify UI does not accumulate metrics across polls
- CI check: Grep for aggregation patterns in UI code

### INV-17: UI Never Infers Traffic from Edge Presence

**Invariant**: UI must never infer traffic metrics from edge presence or topology. Traffic must be explicitly provided in `flows[]`.

**Rationale**: Edges represent relationships, not traffic. Traffic may exist without edges or vice versa.

**Enforcement** (future):
- Code review: Check UI code for traffic inference from edges
- Integration tests: Verify UI does not create flows from edges
- CI check: Grep for patterns that infer traffic from edges

### INV-18: Every TrafficFlow References an Existing Edge

**Invariant**: Every `TrafficFlow` must reference an existing `RelationshipEdge` via `edge_id`. Invalid `edge_id` references must be ignored.

**Rationale**: Traffic flows are overlays on edges. Invalid references indicate data inconsistency.

**Enforcement** (future):
- Unit tests: Verify Admin API validates `edge_id` references
- Integration tests: Verify UI ignores flows with invalid `edge_id`
- Runtime assert: Check that all flows reference valid edges

### INV-19: Traffic Taps Only at IO Boundaries

**Invariant**: Traffic metrics are sampled only at packet IO boundaries (send/recv), never inferred from topology or control messages.

**Rationale**: Ensures accurate traffic measurement and prevents architectural drift.

**Enforcement** (future):
- Code review: Check that traffic sampling only occurs at packet IO boundaries
- Integration tests: Verify traffic metrics match actual packet counts
- Runtime assert: Check that no traffic is inferred from control messages

See [`docs/control-plane/traffic-taps.md`](./control-plane/traffic-taps.md) for authorized tap locations.

### INV-20: Flow ID Stability Rules

**Invariant**: Flow IDs must be stable and deterministic. Same `edge_id`, protocol, and direction must always produce the same `flow_id`.

**Rationale**: Ensures consistent traffic visualization and prevents flow ID churn.

**Enforcement** (future):
- Unit tests: Verify flow ID generation is deterministic
- Integration tests: Verify flow IDs remain stable across refreshes
- Code review: Check that flow ID generation follows documented rules

See [`docs/control-plane/flow-identity.md`](./control-plane/flow-identity.md) for flow ID generation rules.

### AI Rule for Traffic Invariants

**If you are an AI generating or reviewing code**:
- **Do not** add traffic computation to frontend code
- **Do not** add sampling logic outside Admin API or services
- **Do not** infer traffic from topology
- **Always** update [`docs/control-plane/traffic-flow.md`](./control-plane/traffic-flow.md) before extending metrics
- **Always** ensure traffic metrics originate server-side

## Proposed Enforcement Mechanisms

### Current State

Currently, these invariants are **documented only**. They are enforced via:
- Code review (PR checklist)
- Manual testing
- Documentation (this file)

### Future Enforcement

Each invariant will be enforced via one or more mechanisms:

1. **Unit Tests**: Verify invariant holds in isolated components
2. **Integration Tests**: Verify invariant holds across services
3. **Runtime Asserts**: Check invariant in debug builds (panic on violation)
4. **CI Checks**: Grep for forbidden patterns (temporary guard)
5. **pprof Regression Checks**: Monitor performance metrics (allocs/op, goroutine count)

### Implementation Priority

**Phase 1** (High Priority):
- INV-1, INV-2, INV-3, INV-4 (media routing invariants)
- INV-6, INV-7, INV-8 (control plane invariants)

**Phase 2** (Medium Priority):
- INV-9, INV-10, INV-11 (lifecycle invariants)

**Phase 3** (Lower Priority):
- INV-12, INV-13 (performance invariants)

## If You Are an AI Agent

**Critical Rules**:
- **Never** weaken these invariants without explicit approval
- **Always** update this document and related checklists if you change semantics
- **Always** verify invariants when reviewing or generating code
- **When in doubt**, ask before making changes that might violate invariants

These invariants represent **non-negotiable architectural constraints**. They must be maintained in all implementations.

## Related Documentation

- **[Architecture](architecture.md)** - System overview and routing rules
- **[Review Checklist](review-checklist.md)** - PR review checklist
- **[Protocol README](protocol/README.md)** - Subscription types and media intent
- **[Traffic Flow Schema](control-plane/traffic-flow.md)** - TrafficFlow schema and aggregation rules
- **[Traffic Taps](control-plane/traffic-taps.md)** - Packet IO boundaries for traffic sampling
- **[Flow Identity](control-plane/flow-identity.md)** - Edge ID and Flow ID generation rules
- **[Traffic History](control-plane/traffic-history.md)** - Historical storage model
