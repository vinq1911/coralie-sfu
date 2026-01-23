# Coralie SFU Workdir — Cursor Rules (Go 1.25)

You are scaffolding a monorepo-style **work directory** called `coralie-sfu-workdir` that contains multiple independent **Git submodules** (service repos) under `submodules/`, plus shared documentation and tooling at the workdir root.

## Go toolchain
- The project REQUIRES **Go 1.25+**
- Every service must set `go 1.25` in `go.mod`.
- Every service Dockerfile build stage must pin **golang:1.25** explicitly.

## Core services (submodules)
Create directories for these services under `submodules/`:
- `edgegate`      — publisher ingest / interactive terminator (WebRTC/SRTP termination; SIP via external worker)
- `polycore`      — room owner; composite program source; active speaker; mixing/compositing
- `edgerelay`     — program feed replication backbone (RTP/RTCP over UDP)
- `edgepop`       — viewer edge terminator (WebRTC to viewers; pulls program feed via EdgeRelay)
- `streamcaster`  — RTMP edge (receives H.264 program; pushes RTMP; stub is OK)
- `roomdirectory` — epoch/owner lease arbiter (gRPC)

## Non-negotiable constraints
- No fake “done” claims. If media plane is stubbed, say so and leave TODOs.
- Prefer stdlib. Add deps only when they clearly pay off.
- Docs must be updated whenever code/ports/env/targets change.

## Use existing modules where applicable (important)
- Use **Pion** packages where they fit:
  - RTP/RTCP: `github.com/pion/rtp`, `github.com/pion/rtcp`
  - SDP: `github.com/pion/sdp/v3`
  - ICE/STUN/TURN: `github.com/pion/ice/v2`, `github.com/pion/stun`, `github.com/pion/turn/v2`
  - SRTP/DTLS where needed: `github.com/pion/srtp/v2`, `github.com/pion/dtls/v2`
- SIP note:
  - Pion is **not** a SIP stack. Do NOT claim SIP support via Pion.
  - For SIP integration, use `../coralie-sip-worker` directory contents as a reference on how to do it
- Resampling:
  - Where resampling is required, provide an interface and a stub implementation.
  - Document using **libsoxr** via CGO as the intended high-quality resampler, with a “pure Go fallback” placeholder.
  - Keep resampler as a reusable “accumulator resampler” component (streaming-friendly).

## Workdir structure (root-owned)
At repo root create:
- `.cursor/rules.md` (this file)
- `.env.example` (complete, commented)
- `Makefile` (orchestrates services)
- `docker-compose.yaml` (local stack)
- `README.md` (overview + quickstart)
- `VERSION` (default 0.1.0)
- `.gitmodules.example`
- `docs/` (documentation hub)
- `docs/protocol/` (proto + spec)
- `deploy/` (k8s with kustomize base + overlays)
- `hack/` (helper scripts; minimal)

Submodules live under:
- `submodules/<service>/` (each looks like its own repo)

## Git submodules expectations
- Do NOT assume network access.
- Scaffold directories as if they are independent repos.
- Root `make submodules-init` target must PRINT (not run) suggested `git submodule add ...` commands.
- Provide `.gitmodules.example` showing expected layout and placeholder URLs.

## Root image naming convention (must be used everywhere)
- Image repo pattern:
  - `$(DOCKER_REGISTRY)/coralie-sfu-<service>`
- Tags:
  - `$(DOCKER_TAG)` defaults to `$(VERSION)`
  - Optional: `$(GIT_SHA)` short sha
- Example:
  - `reg.r.lastbot.com/coralie-sfu-edgepop:0.1.0`
  - `reg.r.lastbot.com/coralie-sfu-edgepop:0.1.0-<sha>`

Document this in `docs/versioning.md` and root README.

## Root Makefile requirements
Root Makefile must:
- Load `.env` if present; otherwise use `.env.example` values for defaults (safe values only).
- Provide:
  - `make help`
  - `make submodules-init` (prints commands)
  - `make build-<svc>` / `make run-<svc>`
  - `make docker-build-<svc>` / `make docker-push-<svc>`
  - `make build-all` / `make run-all` (docker compose)
  - `make k8s-apply-<svc>` / `make k8s-apply-all`
  - `make k8s-dev-apply-<svc>` / `make k8s-dev-apply-all` (uses overlays/dev)
  - `make fmt` / `make test`
  - `make gen` (proto generation stub; must not hard-fail if protoc missing)
- Never hardcode secrets.

## Kubernetes deploy (Kustomize: base + overlays/dev)
Create:
- `deploy/k8s/base/<svc>/` with Deployment + Service + ConfigMap
- `deploy/k8s/base/kustomization.yaml` aggregating services
- `deploy/k8s/overlays/dev/` with:
  - `kustomization.yaml`
  - patches:
    - image tags -> `:dev`
    - replicas -> 1
    - resource requests low
    - NodePort or port-forward friendly settings
    - env toggles: LOG_LEVEL=debug, DEV_MODE=1, etc.
- Provide `docs/kubernetes-deploy.md` describing how to apply base vs dev overlay.

## Documentation requirements (must be accurate)
Create and keep updated:
- `docs/architecture.md` (includes EdgeGate/PolypCore/EdgeRelay/EdgePop/StreamCaster/RoomDirectory)
- `docs/routing-and-epochs.md` (epoch/lease semantics)
- `docs/program-stream.md` (ProgramKey/epoch/rungs, SSRC/PT, keyframes)
- `docs/local-dev.md` (compose + make)
- `docs/kubernetes-deploy.md` (kustomize base + overlays)
- `docs/observability.md` (health/metrics, pprof optional)
- `docs/security.md` (network boundaries; future mTLS plan)
- `docs/glossary.md`
- `docs/versioning.md`
- `docs/dependencies.md` (why Pion, how libsoxr is planned)

## Service submodule requirements
Each service directory under `submodules/<svc>/` must contain:
- `go.mod` with `go 1.25`
- `cmd/<svc>/main.go`
- `internal/...`
- `README.md`
- `Dockerfile`
- `Makefile`

## File + code maintainability requirements (strict)

### Keep files small (soft max 300 rows)
- All source and doc files must be **small and maintainable**.
- Soft maximum: **~300 lines per file**.
- If a file grows beyond ~300 lines, refactor:
  - extract helpers into `internal/<pkg>/` files
  - split large docs into multiple focused docs
  - keep `main.go` thin (wiring only)

### Every file must be documented (AI-friendly headers)
- Every non-trivial file MUST start with a short header comment explaining:
  - what the file contains
  - why it exists
  - how it relates to other files
- Include an explicit section for automation/agents:

  **Go files:** top-of-file comment must include:
  - `Purpose: ...`
  - `Key responsibilities: ...`
  - `Imports: (why non-stdlib deps exist)`
  - `If you are an AI agent: ...` explaining what is safe to modify, invariants, and where to add new code.

  **Markdown/docs:** include near the top:
  - `Purpose`
  - `Scope`
  - `If you are an AI agent` (what must be kept in sync; what to update when something changes)

### Reuse helpers and avoid duplicate functions
- Create reusable helper functions wherever possible and place them in dedicated files/packages:
  - e.g. `internal/netx/`, `internal/grpcx/`, `internal/metrics/`, `internal/config/`, `internal/logx/`
- Avoid duplicate implementations across services:
  - If the same helper is needed in multiple services, prefer creating a small shared package **within that service** first, and document the intended future extraction strategy.
  - Do not blindly copy/paste; keep helpers consistent.
- Before creating any new helper/function:
  - **search the codebase** to confirm it doesn’t already exist
  - prefer stdlib functionality if available (do not reinvent wheels)
  - prefer proven third-party modules already approved in these rules (e.g. Pion for RTP/RTCP/SDP/ICE)

### Efficiency and allocation discipline
- All code must be as efficient as reasonable for an SFU codebase.
- Avoid heavy repetitive allocations:
  - do not allocate per-packet/per-frame in hot paths
  - preallocate buffers where possible
  - reuse buffers via `sync.Pool` only if it helps and is safe
  - avoid `fmt.Sprintf` in hot loops; prefer structured logging and prebuilt strings
- Be explicit about performance intent:
  - add comments where you intentionally avoid allocations
  - include TODOs for future optimizations where appropriate

### Goroutine lifecycle + clean shutdown (mandatory)
- All goroutines MUST have a clear exit path and terminate cleanly.
- All long-running components must respect a root context:
  - create a `context.Context` in `main` that is cancelled on SIGINT/SIGTERM (Ctrl+C)
  - pass this context into all subsystems
  - every goroutine must `select` on `<-ctx.Done()` and exit promptly
- Use timeouts to ensure shutdown completes:
  - close listeners/sockets
  - stop tickers
  - drain and close channels
  - use `context.WithTimeout` during shutdown to bound cleanup time
- The process must eventually terminate even if peers misbehave.

### “make kill” targets (mandatory)
- Every service must provide a `make kill` target that can force-terminate a stuck local instance.
- Preferred behavior:
  - store PID to a predictable file (e.g. `.run/<svc>.pid`) when starting with `make run`
  - `make kill` reads PID and sends SIGTERM, then SIGKILL if needed
- Root Makefile should also provide:
  - `make kill-<svc>`
  - `make kill-all`

### No “reinventing wheels”
- Do not implement:
  - custom env parsing if stdlib patterns suffice
  - custom logging formats if existing logger wrapper exists
  - custom RTP parsing when Pion RTP/RTCP types exist
- When you create something “new”, justify briefly in the file header or doc why stdlib/modules were insufficient.

Each service must expose:
- HTTP `/healthz` and `/metrics` on `HTTP_PORT` env
- Structured logging (stdlib `log` ok; TODO for coralie-logging-go if desired)
- Config via env vars only (document in service README)

## Protocol scaffold (root-owned)
At root:
- `docs/protocol/proto/coralie_sfu.proto` with:
  - ProgramKey, RenditionMeta ladder (r0/r1...), RtpMapping, UdpFlow
  - RoomDirectory service
  - EdgeRelay service

## Standard service skeleton (mandatory, copy-consistent)

All services MUST implement the same baseline lifecycle + operability behavior. Cursor MUST generate these files (or equivalents) in every `submodules/<svc>/` and keep them consistent.

If a service deviates from this skeleton, the change MUST be justified in the file header and docs, and the deviation must not break `make run` / `make kill` / graceful shutdown.

### Required files per service
Each service MUST include:

1) `cmd/<svc>/main.go`
- MUST:
  - create a root `context.Context` cancelled by SIGINT/SIGTERM (Ctrl+C).
  - pass the context into all subsystems.
  - start HTTP server (and gRPC if applicable) in goroutines.
  - exit on ctx cancellation OR fatal error.
  - perform bounded shutdown using `context.WithTimeout` (default 5s; configurable via flag `-shutdown-timeout`).
  - ensure goroutines exit cleanly (no leaks).

2) `internal/app/config.go`
- MUST:
  - load configuration from environment variables only.
  - define `Config` struct including at least:
    - `ServiceName`
    - `HTTPAddr` (from `HTTP_PORT`)
    - `GRPCAddr` (optional; from `GRPC_PORT`, empty disables)
    - `DevMode` (from `DEV_MODE`)
    - `WritePID` (from `RUN_WRITE_PID`)
  - include basic validation and safe defaults.

3) `internal/app/app.go`
- MUST:
  - encapsulate service lifecycle in an `App` type:
    - `RunHTTP(ctx) error`
    - `RunGRPC(ctx) error` (no-op if disabled)
    - `Shutdown(ctx) error`
  - ensure:
    - HTTP server stops when ctx is cancelled (`Close`/`Shutdown`).
    - gRPC server (if used) stops when ctx is cancelled (`GracefulStop` + deadline).
  - keep `main.go` thin (wiring only), and put logic into `internal/` packages.

4) `internal/run/pidfile.go`
- MUST:
  - write PID file at `.run/<svc>.pid` when `RUN_WRITE_PID=1|true` (default ON in local runs).
  - provide helpers:
    - `MaybeWritePID(service string) error`
    - `RemovePID(service string) error`
  - be safe if file is missing (no hard errors on remove).

5) `Makefile` (service-local)
- MUST have targets:
  - `make build` (builds `bin/<svc>`)
  - `make run` (starts binary; ensures PID file is written; uses `.run/`)
  - `make kill` (terminates PID; sends SIGTERM then SIGKILL if needed; removes pidfile)
  - `make fmt`, `make test`, `make clean`
- `make kill` MUST work even if the service is stuck and not responding to Ctrl+C.

### Root Makefile integration
The root Makefile MUST provide:
- `make kill-<svc>` delegating to `submodules/<svc>/Makefile`
- `make kill-all`

### Shutdown and goroutine invariants (strict)
- Every long-running goroutine MUST:
  - `select` on `<-ctx.Done()` and exit promptly.
  - stop tickers and close resources.
- Shutdown MUST be bounded:
  - Use `context.WithTimeout` during shutdown.
  - Close listeners/sockets even if peers misbehave.
  - Process MUST exit even if cleanup is partial.
- Avoid common leak patterns:
  - never `for {}` loops without ctx checks
  - never block forever on channel send/recv without ctx path
  - always close channels owned by the sender

### Documentation requirement
Each service README and root docs MUST document:
- ports: `HTTP_PORT`, optional `GRPC_PORT`
- how graceful shutdown works
- how PID/`make kill` works
- any additional env vars

### AI-friendly headers
Every generated file must begin with a header comment including:
- Purpose
- Key responsibilities
- If you are an AI agent: what is safe to modify; invariants to preserve
