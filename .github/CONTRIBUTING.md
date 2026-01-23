# Contributing to Coralie SFU

**Purpose**: Guidelines for contributing to the Coralie SFU project.

**Scope**: Covers architectural rules, documentation requirements, and development practices.

**If you are an AI agent**: When contributing code or documentation, follow these guidelines strictly. Never merge interactive and program delivery paths. Always update documentation with changes.

## Architectural Rules

### Interactive vs Program Paths

**Critical Rule**: The Coralie SFU maintains strict separation between interactive and program delivery paths:

- **Publishers (interactive)** → EdgeGate → receive peer streams only
- **Viewers (receive-only)** → EdgePop → receive program stream only
- **NEVER** route PolyCore program output to publishers
- **NEVER** merge EdgeGate and EdgePop responsibilities

This is a **non-negotiable architectural constraint**. See [`docs/architecture.md`](../docs/architecture.md) for details.

## PR Review Checklist

Before submitting a PR, review the architectural checklist:

- **[PR Review Checklist](../docs/review-checklist.md)** - Complete checklist for architectural compliance
- **[Architectural Invariants](../docs/invariants.md)** - System invariants that must always hold

## Documentation Requirements

**All code changes must include documentation updates**:

1. **If routing changed**: Update `docs/architecture.md` and Mermaid diagrams
2. **If protocol changed**: Update `docs/protocol/SPEC.md` and proto definitions
3. **If new service added**: Update service documentation and architecture docs
4. **If terminology changed**: Ensure consistency across all docs

### Documentation Standards

- **Files should stay small**: Keep files under ~300 lines; split if needed
- **Clear headers**: Every file must have Purpose, Scope, and "If you are an AI agent" sections
- **Consistent terminology**: Use "publisher" (not "sender"), "viewer" (not "receiver"), "interactive" vs "program"
- **Update cross-links**: When adding new docs, link from relevant existing docs

## Development Workflow

1. **Create feature branch**: `git checkout -b feature/your-feature`
2. **Make changes**: Follow `.cursor/rules.md` guidelines
3. **Update documentation**: Ensure docs reflect changes
4. **Run tests**: `make test` and `make test-integration`
5. **Check architectural compliance**: Use PR review checklist
6. **Submit PR**: Use the PR template

## Code Standards

- **Go 1.25+**: All code must use Go 1.25 or later
- **File size**: Keep files under ~300 lines
- **Context cancellation**: All goroutines must respect `context.Context`
- **Graceful shutdown**: All services must handle SIGINT/SIGTERM
- **No goroutine leaks**: All loops must have `ctx.Done()` exit path

## Testing

- **Unit tests**: Required for all new functionality
- **Integration tests**: Required for cross-service interactions
- **Deterministic tests**: Avoid flakiness; use explicit timeouts

## Questions?

- Check [`docs/architecture.md`](../docs/architecture.md) for system overview
- Check [`docs/review-checklist.md`](../docs/review-checklist.md) for PR guidelines
- Check [`docs/invariants.md`](../docs/invariants.md) for system invariants
