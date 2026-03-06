# AI Agent Prompting Guide

## Context Loading

When starting work on this project, the agent should read:

1. `CLAUDE.md` (root) - Build/test/lint commands, project conventions
2. `docs/INDEX.md` - Documentation map
3. `task/active/` - Current tasks (if any)

## Effective Prompts

### Code Changes

```
Modify <service> to <behavior>.
- Service is in submodules/<service>/
- Test with: cd submodules/<service> && go test ./...
- Verify with: make smoke (after make dev-up)
```

### Cross-Service Changes

```
This change affects <service1> and <service2>.
- Proto definitions: docs/protocol/proto/
- Regenerate: make gen
- Integration test: cd hack/integration && go test -v -count=1 ./...
```

### Architecture Questions

```
Read docs/architecture.md and docs/invariants.md before answering.
Services: edgegate, polycore, edgerelay, edgepop, streamcaster, roomdirectory.
```

## Project-Specific Instructions

Every source file has an "If you are an AI agent:" comment. Follow those instructions.

Key rules:
- Changes go in submodule directories, not workdir root
- Keep `.env.example` and `docker-compose.yaml` in sync with service config
- Check `docs/invariants.md` before changing room/epoch/ownership logic
- Use `docs/review-checklist.md` criteria for self-review

## Service Map

| Need to change... | Work in... |
|-------------------|-----------|
| WebRTC publisher flow | `submodules/edgegate/` |
| Room ownership/mixing | `submodules/polycore/` |
| Media replication | `submodules/edgerelay/` |
| Viewer delivery | `submodules/edgepop/` |
| RTMP output | `submodules/streamcaster/` |
| Lease/epoch logic | `submodules/roomdirectory/` |
| Admin dashboard API | `submodules/admin-api/` |
| Admin dashboard UI | `submodules/admin-ui/` |
| Proto definitions | `docs/protocol/proto/` |
| CLI tool | `cmd/coralie-sfu-cli/` |
| Integration tests | `hack/integration/` |
| K8s deployment | `deploy/k8s/` |
