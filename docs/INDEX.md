# Documentation Index

Project: **Coralie SFU** - Selective Forwarding Unit for real-time media streaming.

## Structure

| Path | Purpose |
|------|---------|
| `docs/standards/` | Coding standards, testing, security, dependency management |
| `docs/processes/` | Design and implementation workflows |
| `docs/policies/` | Generic and language-specific policies (source for CLAUDE.md) |
| `docs/stacks/golang/` | Go-specific build, dev, test, security guides |
| `docs/design/system/` | System architecture documentation |
| `docs/design/features/` | Per-feature design specs |
| `docs/templates/` | Templates for feature specs, designs, reviews |
| `task/` | Task tracking (active, done, archive) |

## Key Documents

| Document | Description |
|----------|-------------|
| [ARCHITECTURE](design/system/ARCHITECTURE.md) | System overview, services, data flow |
| [SETUP](SETUP.md) | Environment setup guide |
| [TASK_GUIDE](TASK_GUIDE.md) | How to use the task system |
| [PROMPTING](PROMPTING.md) | AI agent prompting patterns |
| [BUILD](stacks/golang/BUILD.md) | Go build commands and conventions |
| [DEVELOPMENT](stacks/golang/DEVELOPMENT.md) | Dev workflow, hot reload, debugging |
| [TESTING](stacks/golang/TESTING.md) | Go testing patterns and commands |

## Existing Project Docs

| Document | Description |
|----------|-------------|
| [architecture.md](architecture.md) | Detailed architecture with diagrams |
| [protocol/SPEC.md](protocol/SPEC.md) | ProgramKey/epoch/rungs, UDP backbone |
| [local-dev.md](local-dev.md) | Docker-compose dev workflow |
| [security.md](security.md) | Network boundaries, auth, encryption |
| [authentication.md](authentication.md) | Nonce challenge, JWT, Ed25519 |
| [glossary.md](glossary.md) | Domain terminology |
| [invariants.md](invariants.md) | System invariants |
| [observability.md](observability.md) | Health checks, metrics |
| [control-plane.md](control-plane.md) | Control plane architecture |
| [review-checklist.md](review-checklist.md) | PR review checklist |
