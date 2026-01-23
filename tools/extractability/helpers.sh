#!/bin/bash
# Purpose: Shared helper functions for extractability analysis scripts.
# If you are an AI agent: Keep functions small, documented, reusable. No duplicate logic.

set -euo pipefail

# Logging helpers
log() {
  echo "[$(date +'%Y-%m-%d %H:%M:%S')] $*" >&2
}

die() {
  log "ERROR: $*"
  exit 1
}

# Require a command to be available
require_cmd() {
  local cmd="$1"
  if ! command -v "$cmd" >/dev/null 2>&1; then
    die "Required command not found: $cmd"
  fi
}

# List all git submodules (returns paths relative to repo root)
list_submodules() {
  local repo_root="${1:-.}"
  git -C "$repo_root" submodule foreach --quiet 'echo "$path"' 2>/dev/null || true
}

# Find all Go modules (returns paths to directories containing go.mod)
find_go_modules() {
  local root="${1:-.}"
  local modules=()
  
  # Check root
  if [ -f "$root/go.mod" ]; then
    modules+=("$root")
  fi
  
  # Check submodules
  while IFS= read -r submodule; do
    local submodule_path="$root/$submodule"
    if [ -f "$submodule_path/go.mod" ]; then
      modules+=("$submodule_path")
    fi
  done < <(list_submodules "$root")
  
  printf '%s\n' "${modules[@]}"
}

# Check if an import path is from Go standard library
# Heuristic: no dots (except for subdomain-like paths) and not a module path
is_std_import() {
  local import_path="$1"
  
  # Standard library packages don't have dots (except for golang.org/x/* which are extended stdlib)
  # This is approximate but fast
  if [[ "$import_path" =~ ^[a-z][a-z0-9_/]*$ ]] && [[ ! "$import_path" =~ \. ]]; then
    return 0
  fi
  
  # Extended stdlib (golang.org/x/*)
  if [[ "$import_path" =~ ^golang\.org/x/ ]]; then
    return 0
  fi
  
  return 1
}

# JSON escape helper (prefer jq, but provide fallback)
json_escape() {
  local text="$1"
  if command -v jq >/dev/null 2>&1; then
    jq -n --arg text "$text" '$text'
  else
    # Simple escape (not perfect but better than nothing)
    echo "$text" | sed 's/\\/\\\\/g; s/"/\\"/g; s/\n/\\n/g; s/\r/\\r/g; s/\t/\\t/g'
  fi
}

# Get module name from go.mod
get_module_name() {
  local mod_dir="$1"
  if [ -f "$mod_dir/go.mod" ]; then
    grep -m1 '^module ' "$mod_dir/go.mod" | awk '{print $2}' || echo "unknown"
  else
    echo "unknown"
  fi
}

# Get git SHA and branch for current repo
get_git_info() {
  local repo_root="${1:-.}"
  local sha branch
  
  sha=$(git -C "$repo_root" rev-parse HEAD 2>/dev/null || echo "unknown")
  branch=$(git -C "$repo_root" rev-parse --abbrev-ref HEAD 2>/dev/null || echo "unknown")
  
  echo "$sha|$branch"
}
