# Task Guide

## Directory Structure

```
task/
  active/       # Currently in-progress tasks
  done/         # Completed tasks
  archive/      # Old tasks for reference
  templates/
    GENERIC.md              # General task template
    golang/
      DESIGN.md             # Go design task
      IMPLEMENTATION.md     # Go implementation task
```

## Workflow

1. **Create**: Copy template to `task/active/<YYYY-MM-DD>-<short-name>.md`
2. **Work**: Update progress, check off items as you go
3. **Complete**: Move to `task/done/`
4. **Archive**: Periodically move old done tasks to `task/archive/`

## Naming Convention

```
task/active/2026-03-06-add-webrtc-stats.md
task/active/2026-03-06-fix-epoch-race.md
```

## For AI Agents

When starting a task:
1. Read relevant task file from `task/active/`
2. Follow the checklist in order
3. Update the task file as you progress
4. Reference design docs if linked

When completing a task:
1. Mark all checklist items done
2. Add summary of changes
3. Move file to `task/done/`
