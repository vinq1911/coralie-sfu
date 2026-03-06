# Implementation Task: [Title]

## Info

| Field | Value |
|-------|-------|
| Created | YYYY-MM-DD |
| Status | Active / Done |
| Services | edgegate / polycore / edgerelay / edgepop / streamcaster / roomdirectory |
| Design Doc | docs/design/features/<name>/DESIGN.md |

## Objective

What needs to be implemented.

## Checklist

### Setup

- [ ] Read design doc
- [ ] Create feature branch: `git checkout -b feat/<name>`

### Implementation

- [ ] Implement in `submodules/<service>/`
- [ ] Add file headers with AI agent instructions
- [ ] Update `.env.example` if new config vars
- [ ] Update `docker-compose.yaml` if ports/services change

### Testing

- [ ] Unit tests pass: `cd submodules/<svc> && go test ./...`
- [ ] Format check: `cd submodules/<svc> && go fmt ./...`
- [ ] Integration test if cross-service
- [ ] Smoke test: `make dev-up && make smoke`

### Documentation

- [ ] Update `docs/architecture.md` if architecture changed
- [ ] Update service README if interface changed

### PR

- [ ] PR created with template
- [ ] Review checklist applied

## Changes Made

| File | Change |
|------|--------|
| | |

## Notes

<!-- Progress notes, decisions, blockers -->
