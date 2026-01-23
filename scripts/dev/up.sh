#!/bin/bash
# Purpose: Start all services via docker-compose and wait for readiness.
# If you are an AI agent: Keep script small, safe, documented. Exit non-zero on failure.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

cd "$REPO_ROOT"

echo "Starting Coralie SFU services via docker-compose..."

# Start services
docker-compose up -d

echo "Waiting for services to become ready..."

# Wait for readiness endpoints (with timeout)
MAX_WAIT=60
ELAPSED=0
SERVICES=(
  "roomdirectory:8085"
  "polycore:8081"
  "edgerelay:8082"
  "edgepop:8083"
  "edgegate:8080"
  "streamcaster:8084"
  "admin-api:8090"
)

READY_COUNT=0
while [ $ELAPSED -lt $MAX_WAIT ]; do
  READY_COUNT=0
  for service in "${SERVICES[@]}"; do
    name="${service%%:*}"
    port="${service##*:}"
    if curl -sf "http://localhost:${port}/healthz" >/dev/null 2>&1; then
      READY_COUNT=$((READY_COUNT + 1))
    fi
  done
  
  if [ $READY_COUNT -eq ${#SERVICES[@]} ]; then
    echo "All services are ready!"
    break
  fi
  
  echo "  Ready: $READY_COUNT/${#SERVICES[@]} (waiting...)"
  sleep 2
  ELAPSED=$((ELAPSED + 2))
done

if [ $READY_COUNT -lt ${#SERVICES[@]} ]; then
  echo "WARNING: Not all services are ready after ${MAX_WAIT}s"
  echo "Check logs with: docker-compose logs"
  exit 1
fi

echo ""
echo "Services are running:"
echo "  - RoomDirectory: http://localhost:8085"
echo "  - PolyCore: http://localhost:8081"
echo "  - EdgeRelay: http://localhost:8082"
echo "  - EdgePop: http://localhost:8083"
echo "  - EdgeGate: http://localhost:8080"
echo "  - StreamCaster: http://localhost:8084"
echo "  - Admin API: http://localhost:8090"
echo ""
echo "View logs: docker-compose logs -f"
echo "Stop services: make dev-down"
