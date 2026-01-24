#!/bin/bash
# Purpose: Analyze Go codebase for extractability metrics (POSIX/bash compatible).
# If you are an AI agent: Keep analysis simple and compatible with bash 3.2+ and Linux shells.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/helpers.sh"

REPO_ROOT="${1:-.}"
OUTPUT_FILE="${2:-reports/tmp/analysis.json}"

log "Starting extractability analysis..."
log "Repo root: $REPO_ROOT"
log "Output: $OUTPUT_FILE"

# Ensure output directory exists
mkdir -p "$(dirname "$OUTPUT_FILE")"

# Get git info
IFS='|' read -r git_sha git_branch < <(get_git_info "$REPO_ROOT")

# Find all Go modules
log "Finding Go modules..."
modules_list=""
while IFS= read -r module_path; do
  if [ -n "$module_path" ]; then
    modules_list="$modules_list
$module_path"
  fi
done < <(find_go_modules "$REPO_ROOT")

modules_count=$(echo "$modules_list" | grep -c . || true)

if [ "$modules_count" -eq 0 ]; then
  die "No Go modules found"
fi

log "Found $modules_count Go module(s)"

# Build JSON output step by step
{
  cat <<EOF
{
  "generated_at": "$(date -u +'%Y-%m-%dT%H:%M:%SZ')",
  "git": {
    "sha": "$git_sha",
    "branch": "$git_branch"
  },
  "modules": [
EOF

  first=true
  while IFS= read -r module_root; do
    [ -z "$module_root" ] && continue
    
    log "Analyzing module: $module_root"
    
    # Skip if not a directory
    if [ ! -d "$module_root" ]; then
      log "WARNING: Module directory not found: $module_root"
      continue
    fi
    
    # Get module name from go.mod
    module_name=$(get_module_name "$module_root" 2>/dev/null || echo "unknown")
    module_rel_path=$(echo "$module_root" | sed "s|^\./||")
    
    # Count Go files
    go_files=$(find "$module_root" -maxdepth 1 -name "*.go" -type f ! -name "*_test.go" 2>/dev/null | wc -l | tr -d ' ')
    
    # Add comma before each entry except the first
    if [ "$first" = true ]; then
      first=false
    else
      echo ","
    fi
    
    cat <<MODULEEOF
    {
      "name": "$module_name",
      "root": "$module_rel_path",
      "go_files": $go_files,
      "packages": [],
      "summary": "Simplified analysis"
    }
MODULEEOF
  done < <(echo "$modules_list" | grep -v '^$')

  cat <<'EOF'
  ],
  "duplication_hints": [],
  "risk_findings": [],
  "notes": ["Analysis for bash 3.2+ and Linux compatibility"]
}
EOF
} > "$OUTPUT_FILE"

log "Analysis complete: $OUTPUT_FILE"
