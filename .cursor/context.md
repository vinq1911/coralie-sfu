# Coralie SFU — Project Context

## Purpose
This file gives Cursor and human contributors a shared “mental model” of Coralie SFU so changes remain aligned with the intended architecture.

## Scope
High-level design intent, component roles, and non-obvious invariants that should not be “simplified away”.

## What Coralie SFU is
Coralie SFU is a distributed, microservice-based SFU focused on:
- room ownership (one owner per room)
- epoch-fenced program streams
- separation of interactive (publishers) vs program (viewers)
- strong operability (presence/control endpoints, clean shutdown, metrics)

## What Coralie SFU is NOT
- Not a monolithic media server.
- Not a peer-to-peer mesh.
- Not a UI-driven orchestration system (UI issues intents; control plane executes them).

## Data plane (media)
### Interactive publishers (EdgeGate)
Publishers (send+receive participants) connect to EdgeGate for WebRTC termination.
Important: interactive participants MUST receive each others' streams via EdgeGate (low latency).
They MUST NOT receive the program composite (would loop back their own audio/video and add delay).

### Program viewers (EdgePop)
Viewers that only watch should connect to EdgePop (viewer terminator).
EdgePop receives the program feed via EdgeRelay and forwards to viewers.

### Room owner (PolyCore)
PolyCore owns rooms, receives publisher media, computes active speaker (auto/manual),
and produces a composite program stream:
- mix audio
- select active speaker video (or compose as configured)
- may have plugins for analysis/AI later

### Backbone (EdgeRelay)
EdgeRelay replicates program RTP/RTCP over UDP from PolyCore to EdgePop and StreamCaster.

### RTMP edge (StreamCaster)
StreamCaster forwards (or later transcodes/composes) to RTMP. It may be stubbed early.

## Control plane
### RoomDirectory (ControlDirectory extensions)
RoomDirectory is the source of truth for:
- room ownership leases + epochs
- instance presence registry (TTL heartbeats)
- watch streams for topology changes

### Admin stack (Admin API + Admin UI)
- Admin API aggregates topology and traffic overlay and exposes `/api/v1/graph`.
- Admin UI renders nodes/edges/flows and issues control intents (future).

## Program stream invariants
- Each room has exactly one owner at a time (one PolyCore).
- Epoch changes invalidate prior program flows.
- EdgeRelay must re-subscribe on epoch change.
- Program composite is expected to have more latency than interactive paths.

## Traffic visualization invariants (high level)
- Traffic metrics are sampled at packet IO boundaries in services (PolyCore/EdgeRelay).
- Traffic aggregation is server-side (Admin API / aggregator).
- Admin UI MUST NOT compute traffic metrics; it only renders `flows[]`.

## If you are an AI agent
- Do not collapse interactive + program paths into one for convenience.
- Do not compute traffic math in the UI.
- Preserve epoch semantics: epoch change => new flow identity.
- If you add a new service, implement presence/control endpoints and document them.
