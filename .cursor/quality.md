# Coralie SFU — Quality & Performance Rules

## Purpose
Provide concrete quality, performance, and operability expectations that apply across all services and tooling.

## Scope
Applies to Go services, admin-api, scripts, and shared tooling. UI rules are included where relevant.

## Performance rules (Go)
- Avoid per-packet/per-frame allocations in hot paths.
- Prefer preallocated buffers and reuse; use sync.Pool only when it measurably helps.
- Avoid fmt.Sprintf in hot loops; prefer structured logging and stable strings.
- Keep data-oriented layouts when processing lots of media (slices of structs vs scattered pointers).

## Concurrency & lifecycle
- Every goroutine must have a clear exit path via ctx cancellation.
- Every ticker must be stopped; every channel send/recv must have a ctx path or bounded buffer.
- Use bounded shutdown: context.WithTimeout on shutdown; close listeners/sockets even if peers misbehave.

## Operability baseline
Each service should have:
- /healthz (liveness)
- /readyz (dependency readiness)
- /metrics (Prometheus-friendly; stub acceptable with TODO)
- predictable logs on:
  - startup (version, instance id, ports)
  - registration to ControlDirectory
  - reconnect/backoff events
  - shutdown

Heartbeat logs should be DEBUG, not INFO, to avoid noise.

## UI rules (Admin UI)
- Admin UI must not compute traffic metrics (bps/pps/loss/jitter); only render flows[].
- Admin UI must not call individual services directly for topology. It should query Admin API.
- Traffic overlay animation must be efficient (avoid per-frame DOM selections over all flows).

## File size rule
- Soft max ~300 lines per file. Split functionality across focused files/packages.

## If you are an AI agent
- When touching hot paths, add a short note about allocation behavior.
- Prefer minimal changes; avoid broad refactors unless requested.
- If you introduce a new dependency, justify it in the file header and `docs/dependencies.md`.
