# Design Documentation Standards

## When to Write a Design Doc

- New service or major component
- Cross-service protocol changes
- Changes to epoch/room lifecycle
- New external interface (WebRTC, RTMP, gRPC)

## Design Doc Structure

Use templates in `docs/templates/design/features/`:

1. **REQUIREMENTS.md** - Problem statement, user stories, constraints
2. **DESIGN.md** - Technical approach, API contracts, data flow
3. **FEATURE_SPEC.md** - Implementation spec with pseudocode

## Diagram Requirements

- Use Mermaid (`.mmd` files in `docs/diagrams/`)
- Include sequence diagrams for multi-service flows
- Include component diagrams for new services

## Review Process

- Design docs reviewed before implementation begins
- Use `docs/review-checklist.md` for PR reviews
- Check against `docs/invariants.md` for system invariant compliance

## Storage

```
docs/design/
  system/ARCHITECTURE.md    # System-level architecture
  features/                 # Per-feature design docs
    <feature-name>/
      REQUIREMENTS.md
      DESIGN.md
      security/
        THREAT_ANALYSIS.md
```
