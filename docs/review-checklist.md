# Coralie SFU — Architectural PR Checklist

**Purpose**: PR review checklist to prevent architectural drift in Coralie SFU, especially regarding media routing.

**Scope**: Covers interactive vs program routing, control plane correctness, latency, service boundaries, and documentation.

**If you are an AI agent**: Use this checklist when reviewing or generating code. Never merge interactive and program delivery paths. When in doubt, ask before routing media.

## Interactive vs Program Routing

- [ ] Does this change avoid routing PolyCore program output to publishers?
- [ ] Are publishers receiving peer streams via EdgeGate only?
- [ ] Are viewers receiving the program via EdgePop only?
- [ ] Is there any code path that sends program stream to EdgeGate?
- [ ] Is there any code path that sends peer streams to EdgePop (unless explicitly required)?

## Control Plane Correctness

- [ ] Are RoomDirectory epochs used only for program ownership?
- [ ] Does interactive SFU logic avoid epoch coupling unless explicitly required?
- [ ] Are lease operations correctly scoped to program ownership?

## Latency & UX

- [ ] Does this change avoid introducing additional latency into interactive paths?
- [ ] Does it avoid echo / self-video return for publishers?
- [ ] Are compositing delays isolated to program stream path only?

## Service Boundaries

- [ ] Does EdgeGate only handle publishers (not viewers)?
- [ ] Does EdgePop only handle viewers (not publishers)?
- [ ] Does PolyCore emit program stream to EdgeRelay (not back to EdgeGate)?

## Diagrams & Documentation

- [ ] If routing changed, were `docs/architecture.md` and Mermaid diagrams updated?
- [ ] Is terminology consistent (publisher vs viewer, interactive vs program)?
- [ ] Are new participant types or routing paths documented?

## Protocol & API Changes

- [ ] If proto changed, is `docs/protocol/SPEC.md` updated?
- [ ] Are subscription types clearly marked (INTERACTIVE vs PROGRAM)?
- [ ] Do new RPCs respect the interactive/program separation?

## AI-Specific Guardrail

> **If you are an AI reviewing or generating code:**
> - **Never** merge interactive and program delivery paths
> - **Never** assume the composite stream is suitable for real-time interaction
> - **Never** route PolyCore program output to publishers
> - **Never** collapse EdgeGate and EdgePop responsibilities
> - **When in doubt**, ask before routing media

### Common Anti-Patterns to Avoid

- ❌ Routing program stream to EdgeGate
- ❌ Routing peer streams to EdgePop
- ❌ Allowing publishers to subscribe to program stream
- ❌ Mixing interactive and program logic in the same component
- ❌ Using epochs for interactive SFU routing (epochs are for program ownership only)

## Related Documentation

- **[Architecture](architecture.md)** - System overview and routing rules
- **[Invariants](invariants.md)** - System invariants that must always hold
- **[Protocol README](protocol/README.md)** - Subscription types and media intent
- **[Program Stream](program-stream.md)** - Program stream concepts and delivery
- **[Routing and Epochs](routing-and-epochs.md)** - Endpoint resolution
