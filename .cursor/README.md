# .cursor directory

## Purpose
`.cursor/` contains project-local instructions that shape how Cursor (and other AI agents) generate and modify code in this repository.

These files are part of the repo’s “constitution”:
- architectural invariants
- safety guardrails
- quality expectations
- preferred workflows

## How Cursor uses this
Cursor reads `.cursor/*` as persistent project guidance. It biases every completion and refactor toward these rules.

## Files
- `rules.md` — non-negotiable repo scaffolding + service requirements.
- `context.md` — architecture mental model and invariants (what not to simplify away).
- `quality.md` — performance/operability rules and file size guidance.
- `ai-guardrails.md` — explicit instructions for AI agents (safety + scope).
- `workflows.md` — recommended process for features, analysis, and docs-first work.

## If you are an AI agent
- Treat these as hard constraints unless explicitly told otherwise.
- If a rule conflicts with a user request, explain the conflict and propose a safe alternative.
