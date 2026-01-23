#!/bin/bash
# Purpose: Orchestrate extractability analysis pipeline.
# If you are an AI agent: Keep orchestration simple, fail fast, clean up temp files.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/helpers.sh"

REPO_ROOT="${1:-.}"

log "Starting extractability pipeline..."

# Check required commands
require_cmd go
require_cmd git
require_cmd jq
require_cmd rg || require_cmd grep

# Ensure we're in the repo root
if [ ! -f "$REPO_ROOT/.git/config" ] && [ ! -d "$REPO_ROOT/.git" ]; then
  die "Not a git repository: $REPO_ROOT"
fi

# Create output directories
mkdir -p reports/tmp
mkdir -p reports

# Run analysis
log "Running analysis..."
"$SCRIPT_DIR/analyze.sh" "$REPO_ROOT" reports/tmp/analysis.json || {
  log "WARNING: Analysis completed with errors (non-fatal)"
}

# Render Markdown
if [ -f reports/tmp/analysis.json ]; then
  log "Rendering Markdown report..."
  "$SCRIPT_DIR/render_md.sh" reports/tmp/analysis.json reports/tmp/extractability.md || {
    die "Failed to render Markdown"
  }
else
  die "Analysis JSON not found"
fi

# Generate timestamped files
TIMESTAMP=$(date +'%Y-%m-%d')
TIMESTAMPED_JSON="reports/extractability-${TIMESTAMP}.json"
TIMESTAMPED_MD="reports/extractability-${TIMESTAMP}.md"

cp reports/tmp/analysis.json "$TIMESTAMPED_JSON"
cp reports/tmp/extractability.md "$TIMESTAMPED_MD"

log "Created timestamped reports:"
log "  - $TIMESTAMPED_JSON"
log "  - $TIMESTAMPED_MD"

# Update latest symlinks/files
LATEST_JSON="reports/latest-extractability.json"
LATEST_MD="reports/latest-extractability.md"

cp reports/tmp/analysis.json "$LATEST_JSON"
cp reports/tmp/extractability.md "$LATEST_MD"

log "Updated latest reports:"
log "  - $LATEST_JSON"
log "  - $LATEST_MD"

log "Pipeline complete!"
