#!/bin/bash
# Purpose: Render extractability analysis JSON into readable Markdown (POSIX/bash compatible).
# If you are an AI agent: Keep output simple and compatible with bash 3.2+ and Linux shells.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/helpers.sh"

INPUT_FILE="${1:-reports/tmp/analysis.json}"
OUTPUT_FILE="${2:-reports/tmp/extractability.md}"

if [ ! -f "$INPUT_FILE" ]; then
  die "Input file not found: $INPUT_FILE"
fi

log "Rendering Markdown report from $INPUT_FILE"

# Ensure output directory exists
mkdir -p "$(dirname "$OUTPUT_FILE")"

{
  cat <<'EOF'
# Extractability Report

EOF

  echo "**Generated:** $(jq -r '.generated_at' "$INPUT_FILE")"
  echo "**Git SHA:** $(jq -r '.git.sha' "$INPUT_FILE")"
  echo "**Git Branch:** $(jq -r '.git.branch' "$INPUT_FILE")"
  echo ""
  echo "## Modules Analyzed"
  echo ""
  
  # Extract module information
  jq -r '.modules[] | "- **\(.name)** (`\(.root)`) - \(.module_type) | \(.go_files) source files, \(.go_test_files) tests, \(.packages) packages, \(.internal_packages) internal packages, \(.commands) commands"' "$INPUT_FILE" || echo "- No modules found"
  
  echo ""
  echo "## Notes"
  echo ""
  jq -r '.notes[]? // "Simplified analysis for bash 3.2 compatibility"' "$INPUT_FILE" || echo "- Analysis complete"
  
} > "$OUTPUT_FILE"

log "Markdown report created: $OUTPUT_FILE"
