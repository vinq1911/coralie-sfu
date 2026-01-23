# Extractability Reports

**Purpose**: Directory for extractability analysis reports and artifacts.

## What Gets Committed

Only the **latest** reports are committed to git:
- `latest-extractability.json` - Latest analysis (JSON)
- `latest-extractability.md` - Latest report (Markdown)

These are updated automatically by CI and should be reviewed in PRs.

## Historical Reports

Timestamped reports are **NOT** committed to git. They are available as:
- **CI Artifacts**: Download from GitHub Actions workflow runs
- **Local files**: Generated when running `./tools/extractability/run.sh` locally

Format: `extractability-YYYY-MM-DD.{json,md}`

## Temporary Files

The `tmp/` directory (if present) contains temporary analysis files and should be ignored by git.

## Viewing Reports

- **Markdown**: View `latest-extractability.md` directly in GitHub or any Markdown viewer
- **JSON**: Use `jq` or any JSON viewer for structured analysis
- **CI Artifacts**: Download from GitHub Actions for historical reports
