# Coralie SFU — Preferred Workflows

## Purpose
How to approach work in this repo in a way that stays reliable as the system grows.

## Scope
Applies to feature work, refactors, bugfixes, and analysis tasks.

## Feature workflow (recommended)
1) Identify ownership: which service(s) should change.
2) Confirm invariants in docs (routing/epochs/program-stream/control-plane).
3) Implement minimal slice:
   - wiring + config + readiness
   - minimal tests/smoke
4) Update docs in the same commit:
   - ports/env vars
   - new endpoints
   - new invariants
5) Run local smoke:
   - `make build-all`
   - `make run-all` (compose)
   - `scripts/dev/smoke.sh`

## Analysis workflow (Codex-style)
When asked to analyze state:
- Separate “scaffold” vs “real”.
- Cite file paths.
- Identify blockers that prevent end-to-end connectivity.
- Provide a 5–10 commit plan with test commands.

## Docs-first patterns for risky areas
- Traffic: define schema + taps + identity + history before implementing.
- Control operations: define intent schema before implementing orchestration.
- Auth: define replaceable seam before enforcing strict auth.

## Local dev workflow
- Prefer `docker-compose` + root Makefile orchestration.
- Keep dev scripts small:
  - up/down/logs/smoke
- Ensure `make kill` exists per service and at root.

## If you are an AI agent
- Propose changes as a sequence of small commits.
- Each commit must be verifiable via a command (build/test/smoke).
- Keep UI thin; push computation server-side.
