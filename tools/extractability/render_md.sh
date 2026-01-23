#!/bin/bash
# Purpose: Render extractability analysis JSON into readable Markdown.
# If you are an AI agent: Keep output clear, actionable, well-formatted.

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
  cat <<EOF
# Extractability Report

**Generated:** $(jq -r '.generated_at' "$INPUT_FILE")  
**Git SHA:** $(jq -r '.git.sha' "$INPUT_FILE")  
**Branch:** $(jq -r '.git.branch' "$INPUT_FILE")

## Summary

This report identifies Go packages that are good candidates for extraction into standalone OSS modules.

**Extractability Score Formula:**
- +20 points per fan-in (packages importing this package)
- -5 points per external dependency
- -10 points per internal import
- -2 points per commit in last 90 days (churn)
- -30 points if risk flags present

Scores range from 0-100. Higher scores indicate better extraction candidates.

## Top Candidates to Extract

EOF

  # Top 20 packages by extractability score
  jq -r '.modules[] | .packages[] | select(.extractability_score > 0) | "\(.extractability_score)|\(.import_path)|\(.fan_in)|\(.external_deps_count)|\(.internal_imports_count)|\(.churn_score)"' "$INPUT_FILE" | \
    sort -t'|' -k1 -rn | head -20 | \
    awk -F'|' 'BEGIN {
      print "| Score | Package | Fan-In | Ext Deps | Int Imports | Churn |"
      print "|-------|---------|--------|----------|-------------|-------|"
    }
    {
      printf "| %d | `%s` | %d | %d | %d | %d |\n", $1, $2, $3, $4, $5, $6
    }'

  cat <<EOF

### Suggested Module Names

Based on directory structure, suggested module names for top candidates:

EOF

  # Extract top candidates and suggest module names
  jq -r '.modules[] | .packages[] | select(.extractability_score > 50) | "\(.extractability_score)|\(.import_path)|\(.dir)"' "$INPUT_FILE" | \
    sort -t'|' -k1 -rn | head -10 | \
    awk -F'|' '{
      # Extract last component of import path or directory
      module_name = $2
      gsub(/.*\//, "", module_name)
      if (module_name == "") {
        # Fallback to directory name
        split($3, parts, "/")
        module_name = parts[length(parts)]
      }
      printf "- **%s** (score: %d) → Suggested: `coralie-sfu-%s`\n", $2, $1, module_name
    }'

  cat <<EOF

## Duplication Clusters

The following patterns appear across multiple modules, indicating potential for shared libraries:

EOF

  jq -r '.duplication_hints[] | "### `\(.pattern)`\n- **Count:** \(.count) occurrences\n- **Examples:** \(.examples | join(", "))\n"' "$INPUT_FILE"

  cat <<EOF

## Risk Findings

The following files match risk patterns (sensitive files, secrets, etc.). These should **NOT** be extracted to OSS:

EOF

  jq -r '.risk_findings[] | "### \(.rule)\n- Files: \(.paths | join(", "))\n"' "$INPUT_FILE" | head -50

  cat <<EOF

## Recommended Next Actions

1. **Review top candidates** (score > 50) for extraction feasibility
2. **Address risk findings** before considering OSS publication
3. **Consolidate duplication clusters** into shared libraries
4. **Manual review required** - this report is heuristic-based

## Module Breakdown

EOF

  # Per-module summary
  jq -r '.modules[] | "### \(.name)\n- **Root:** \(.root)\n- **Packages:** \(.packages | length)\n- **Avg Score:** \(([.packages[].extractability_score] | add / length | floor)\n- **Top Package:** \(.packages | sort_by(-.extractability_score) | .[0].import_path // "none")\n"' "$INPUT_FILE"

} > "$OUTPUT_FILE"

log "Markdown report written to: $OUTPUT_FILE"
