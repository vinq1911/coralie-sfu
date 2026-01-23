# Pull Request

**Purpose**: Template for Coralie SFU pull requests.

**If you are an AI agent**: When creating PRs, ensure all checklist items are verified. Never merge interactive and program delivery paths.

## Description

<!-- Describe your changes here -->

## Architectural Reminders

Before submitting, please verify:

- **Publishers (interactive participants)** connect to **EdgeGate** and receive **other publishers' streams only**
- **Publishers MUST NOT** receive the PolyCore program stream (causes echo/self-video)
- **Viewers (receive-only)** connect to **EdgePop** and receive the **PolyCore program stream** via EdgeRelay
- These paths are **never merged** or **cross-routed**

See [`docs/review-checklist.md`](../docs/review-checklist.md) for complete architectural checklist.

## Checklist

### Interactive vs Program Routing (Required)

- [ ] Does this change avoid routing PolyCore program output to publishers?
- [ ] Are publishers receiving peer streams via EdgeGate only?
- [ ] Are viewers receiving the program via EdgePop only?
- [ ] Is there any code path that sends program stream to EdgeGate?
- [ ] Is there any code path that sends peer streams to EdgePop (unless explicitly required)?

### Control Plane Correctness

- [ ] Are RoomDirectory epochs used only for program ownership?
- [ ] Does interactive SFU logic avoid epoch coupling unless explicitly required?
- [ ] Are lease operations correctly scoped to program ownership?

### Latency & UX

- [ ] Does this change avoid introducing additional latency into interactive paths?
- [ ] Does it avoid echo / self-video return for publishers?
- [ ] Are compositing delays isolated to program stream path only?

### Service Boundaries

- [ ] Does EdgeGate only handle publishers (not viewers)?
- [ ] Does EdgePop only handle viewers (not publishers)?
- [ ] Does PolyCore emit program stream to EdgeRelay (not back to EdgeGate)?

### Documentation

- [ ] If routing changed, were `docs/architecture.md` and Mermaid diagrams updated?
- [ ] Is terminology consistent (publisher vs viewer, interactive vs program)?
- [ ] Are new participant types or routing paths documented?

### Testing

- [ ] Are unit tests added/updated?
- [ ] Are integration tests added/updated (if applicable)?
- [ ] Do tests verify routing correctness (publishers → EdgeGate, viewers → EdgePop)?

## Screenshots / Logs / Metrics

<!-- Optional: Add screenshots, logs, or metrics that demonstrate the change -->

## Rollback Plan

<!-- One-liner: How to rollback if this change causes issues -->

Example: "Revert commit and redeploy affected service(s)"

## Related Issues

<!-- Link to related issues or discussions -->

## Additional Notes

<!-- Any additional context or notes for reviewers -->
