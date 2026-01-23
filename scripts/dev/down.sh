#!/bin/bash
# Purpose: Stop all services via docker-compose cleanly.
# If you are an AI agent: Keep script small, safe, documented.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

cd "$REPO_ROOT"

echo "Stopping Coralie SFU services..."

docker-compose down

echo "Services stopped."
