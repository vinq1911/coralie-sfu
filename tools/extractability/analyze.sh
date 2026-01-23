#!/bin/bash
# Purpose: Analyze Go codebase for extractability metrics.
# If you are an AI agent: Keep analysis fast, approximate is OK. Document heuristics.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/helpers.sh"

REPO_ROOT="${1:-.}"
OUTPUT_FILE="${2:-reports/tmp/analysis.json}"
SKIP_CHURN="${EXTRACTABILITY_SKIP_CHURN:-0}"

log "Starting extractability analysis..."
log "Repo root: $REPO_ROOT"
log "Output: $OUTPUT_FILE"

# Ensure output directory exists
mkdir -p "$(dirname "$OUTPUT_FILE")"

# Get git info
IFS='|' read -r git_sha git_branch < <(get_git_info "$REPO_ROOT")

# Initialize JSON structure
TMP_JSON=$(mktemp)
cat > "$TMP_JSON" <<EOF
{
  "generated_at": "$(date -u +'%Y-%m-%dT%H:%M:%SZ')",
  "git": {
    "sha": "$git_sha",
    "branch": "$git_branch"
  },
  "modules": [],
  "duplication_hints": [],
  "risk_findings": []
}
EOF

# Find all Go modules
log "Finding Go modules..."
mapfile -t modules < <(find_go_modules "$REPO_ROOT")

if [ ${#modules[@]} -eq 0 ]; then
  die "No Go modules found"
fi

log "Found ${#modules[@]} Go module(s)"

# Process each module
for module_root in "${modules[@]}"; do
  log "Analyzing module: $module_root"
  
  module_name=$(get_module_name "$module_root")
  module_rel_path=$(realpath --relative-to="$REPO_ROOT" "$module_root" 2>/dev/null || echo "$module_root")
  
  # Get all packages in this module
  if ! cd "$module_root" 2>/dev/null; then
    log "WARNING: Cannot cd to $module_root, skipping"
    continue
  fi
  
  # Use go list to get package information
  PACKAGES_JSON=$(mktemp)
  if ! go list -json ./... > "$PACKAGES_JSON.raw" 2>/dev/null; then
    log "WARNING: go list failed for $module_root, skipping"
    cd "$REPO_ROOT"
    continue
  fi
  
  # Convert go list output to array
  jq -s '.' "$PACKAGES_JSON.raw" > "$PACKAGES_JSON"
  
  # Build import graph for fan-in calculation
  declare -A fan_in_map
  
  # First pass: build fan-in map
  while IFS= read -r pkg_data; do
    import_path=$(echo "$pkg_data" | jq -r '.ImportPath // empty')
    [ -z "$import_path" ] && continue
    
    # Only count imports within the same module
    while IFS= read -r imp; do
      # Skip stdlib
      if is_std_import "$imp"; then
        continue
      fi
      
      # Only count if it's within the same module
      if [[ "$imp" =~ ^${module_name} ]] && [[ ! "$imp" =~ /internal/ ]]; then
        fan_in_map["$imp"]=$((${fan_in_map["$imp"]:-0} + 1))
      fi
    done < <(echo "$pkg_data" | jq -r '.Imports[]? // empty')
  done < <(jq -c '.[]' "$PACKAGES_JSON")
  
  # Second pass: process each package
  PACKAGES_ARRAY=$(mktemp)
  jq -n '[]' > "$PACKAGES_ARRAY"
  
  while IFS= read -r pkg_data; do
    import_path=$(echo "$pkg_data" | jq -r '.ImportPath // empty')
    dir=$(echo "$pkg_data" | jq -r '.Dir // empty')
    
    [ -z "$import_path" ] || [ -z "$dir" ] && continue
    
    # Calculate metrics
    fan_in=${fan_in_map["$import_path"]:-0}
    
    # Count external deps and internal imports
    external_count=0
    internal_count=0
    
    while IFS= read -r imp; do
      if is_std_import "$imp"; then
        continue
      fi
      
      # Check if same module
      if [[ "$imp" =~ ^${module_name} ]]; then
        # Check if internal
        if [[ "$imp" =~ /internal/ ]] || [[ "$imp" =~ coralie-sfu- ]] && [[ ! "$imp" =~ ^${module_name} ]]; then
          ((internal_count++))
        fi
      else
        ((external_count++))
      fi
    done < <(echo "$pkg_data" | jq -r '.Imports[]? // empty')
    
    # Estimate exported identifiers (heuristic)
    exported_count=0
    if [ -d "$dir" ]; then
      exported_count=$(find "$dir" -maxdepth 1 -name '*.go' -type f ! -name '*_test.go' -exec grep -h '^type [A-Z]\|^func [A-Z]\|^const [A-Z]\|^var [A-Z]' {} \; 2>/dev/null | wc -l | tr -d ' ' || echo "0")
    fi
    
    # Churn score (last 90 days)
    churn_score=0
    if [ "$SKIP_CHURN" = "0" ]; then
      if git log --since="90 days ago" --oneline -- "$dir" 2>/dev/null | grep -q .; then
        churn_score=$(git log --since="90 days ago" --oneline -- "$dir" 2>/dev/null | wc -l | tr -d ' ' || echo "0")
      fi
    fi
    
    # Risk flags (check for sensitive patterns)
    risk_flags=()
    if find "$dir" -type f \( -name 'id_*' -o -name '*.key' -o -name '*private*' -o -name '*.pem' -o -name '.env' -o -name 'kubeconfig*' \) 2>/dev/null | grep -q .; then
      risk_flags+=("sensitive_files")
    fi
    
    # Calculate extractability score (0-100)
    score=$((fan_in * 20 - external_count * 5 - internal_count * 10 - churn_score * 2))
    if [ ${#risk_flags[@]} -gt 0 ]; then
      score=$((score - 30))
    fi
    
    # Clamp to 0-100
    if [ $score -lt 0 ]; then
      score=0
    elif [ $score -gt 100 ]; then
      score=100
    fi
    
    # Build package JSON
    pkg_obj=$(jq -n \
      --arg dir "$dir" \
      --arg import_path "$import_path" \
      --argjson fan_in "$fan_in" \
      --argjson external_deps "$external_count" \
      --argjson internal_imports "$internal_count" \
      --argjson exported_count "$exported_count" \
      --argjson churn_score "$churn_score" \
      --argjson score "$score" \
      --argjson risk_flags "$(printf '%s\n' "${risk_flags[@]}" | jq -R -s 'split("\n") | map(select(. != ""))')" \
      '{
        dir: $dir,
        import_path: $import_path,
        fan_in: $fan_in,
        external_deps_count: $external_deps,
        internal_imports_count: $internal_imports,
        exported_idents_estimate: $exported_count,
        churn_score: $churn_score,
        risk_flags: $risk_flags,
        extractability_score: $score,
        notes: []
      }')
    
    jq --argjson pkg "$pkg_obj" '. += [$pkg]' "$PACKAGES_ARRAY" > "$PACKAGES_ARRAY.new"
    mv "$PACKAGES_ARRAY.new" "$PACKAGES_ARRAY"
  done < <(jq -c '.[]' "$PACKAGES_JSON")
  
  # Add module to main JSON
  module_obj=$(jq -n \
    --arg name "$module_name" \
    --arg root "$module_rel_path" \
    --slurpfile packages "$PACKAGES_ARRAY" \
    '{
      name: $name,
      root: $root,
      packages: $packages
    }')
  
  jq --argjson module "$module_obj" '.modules += [$module]' "$TMP_JSON" > "$TMP_JSON.new"
  mv "$TMP_JSON.new" "$TMP_JSON"
  
  cd "$REPO_ROOT"
  rm -f "$PACKAGES_JSON" "$PACKAGES_JSON.raw" "$PACKAGES_ARRAY"
done

# Duplication hints (simple pattern matching)
log "Scanning for duplication hints..."
DUPLICATION_JSON=$(mktemp)
jq -n '[]' > "$DUPLICATION_JSON"

# Common patterns to check
patterns=("presence" "backoff" "config" "healthz" "readyz" "NewClient" "Heartbeat" "Register")
for pattern in "${patterns[@]}"; do
  count=$(find "$REPO_ROOT" -type f -name '*.go' -exec grep -l "$pattern" {} \; 2>/dev/null | wc -l | tr -d ' ' || echo "0")
  if [ "$count" -gt 1 ]; then
    examples=$(find "$REPO_ROOT" -type f -name '*.go' -exec grep -l "$pattern" {} \; 2>/dev/null | head -5 | jq -R -s 'split("\n") | map(select(. != ""))')
    jq --arg pattern "$pattern" --argjson count "$count" --argjson examples "$examples" \
      '. += [{
        pattern: $pattern,
        count: ($count | tonumber),
        examples: $examples
      }]' "$DUPLICATION_JSON" > "$DUPLICATION_JSON.new"
    mv "$DUPLICATION_JSON.new" "$DUPLICATION_JSON"
  fi
done

jq --slurpfile dup "$DUPLICATION_JSON" '.duplication_hints = $dup[0]' "$TMP_JSON" > "$TMP_JSON.new"
mv "$TMP_JSON.new" "$TMP_JSON"

# Risk findings
log "Scanning for risk patterns..."
RISK_JSON=$(mktemp)
jq -n '[]' > "$RISK_JSON"

# File patterns (limit scope to avoid scanning outside repo)
file_patterns=("id_*" "*.key" "*private*" "*.pem")
for pattern in "${file_patterns[@]}"; do
  files=$(find "$REPO_ROOT" -type f -name "$pattern" 2>/dev/null | head -20 | jq -R -s 'split("\n") | map(select(. != ""))')
  if [ "$(echo "$files" | jq 'length')" -gt 0 ]; then
    jq --arg rule "file_pattern:$pattern" --argjson paths "$files" \
      '. += [{
        rule: $rule,
        paths: $paths
      }]' "$RISK_JSON" > "$RISK_JSON.new"
    mv "$RISK_JSON.new" "$RISK_JSON"
  fi
done

# String patterns (paths only, no values) - limit to Go and YAML files
if command -v rg &> /dev/null; then
  string_patterns=("BEGIN PRIVATE KEY" "AKIA" "SECRET" "TOKEN=")
  for pattern in "${string_patterns[@]}"; do
    files=$(rg -l --type go --type yaml "$pattern" "$REPO_ROOT" 2>/dev/null | head -20 | jq -R -s 'split("\n") | map(select(. != ""))' || echo "[]")
    if [ "$(echo "$files" | jq 'length')" -gt 0 ]; then
      jq --arg rule "string_pattern:$pattern" --argjson paths "$files" \
        '. += [{
          rule: $rule,
          paths: $paths
        }]' "$RISK_JSON" > "$RISK_JSON.new"
      mv "$RISK_JSON.new" "$RISK_JSON"
    fi
  done
fi

jq --slurpfile risk "$RISK_JSON" '.risk_findings = $risk[0]' "$TMP_JSON" > "$OUTPUT_FILE"

log "Analysis complete: $OUTPUT_FILE"

# Cleanup
rm -f "$TMP_JSON" "$DUPLICATION_JSON" "$RISK_JSON"
