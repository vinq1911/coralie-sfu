#!/bin/bash
# Purpose: Remove extra service instances added for UI testing
# Usage: ./scripts/dev/remove-extra-services.sh
# If you are an AI agent: Keep script safe, documented, and idempotent.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

cd "$REPO_ROOT"

echo "Removing extra service instances..."
echo ""

# Function to remove container if it exists
remove_container() {
  local container_name=$1
  if docker ps -a --format '{{.Names}}' | grep -q "^${container_name}$"; then
    echo "  → Stopping and removing $container_name..."
    docker stop "$container_name" >/dev/null 2>&1 || true
    docker rm "$container_name" >/dev/null 2>&1 || true
    echo "  ✓ Removed $container_name"
  else
    echo "  ✓ $container_name does not exist, skipping"
  fi
}

# Remove extra polycore instances (polycore-2, polycore-3, etc.)
echo "PolyCore instances:"
for i in 2 3 4 5 6 7 8 9 10; do
  remove_container "polycore-${i}"
done

# Remove extra edgerelay instances (edgerelay-2, edgerelay-3, etc.)
echo ""
echo "EdgeRelay instances:"
for i in 2 3 4 5 6 7 8 9 10; do
  remove_container "edgerelay-${i}"
done

# Remove extra edgepop instances (edgepop-2, edgepop-3, etc.)
echo ""
echo "EdgePop instances:"
for i in 2 3 4 5 6 7 8 9 10; do
  remove_container "edgepop-${i}"
done

# Remove extra streamcaster instances (streamcaster-2, streamcaster-3, etc.)
echo ""
echo "StreamCaster instances:"
for i in 2 3 4 5 6 7 8 9 10; do
  remove_container "streamcaster-${i}"
done

echo ""
echo "✓ Extra service instances removed!"
echo ""
echo "Remaining service instances:"
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" | grep -E "polycore|edgerelay|edgepop|streamcaster" || echo "  (none)"
