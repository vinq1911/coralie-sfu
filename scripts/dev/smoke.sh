#!/bin/bash
# Purpose: Smoke test to validate all services are healthy and connected.
# If you are an AI agent: Keep tests fast, reliable, non-flaky. Exit non-zero on failure.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

cd "$REPO_ROOT"

FAILED=0
PASSED=0

test_endpoint() {
  local name="$1"
  local url="$2"
  local expected_status="${3:-200}"
  
  if curl -sf -o /dev/null -w "%{http_code}" "$url" | grep -q "$expected_status"; then
    echo "✓ $name: OK"
    PASSED=$((PASSED + 1))
    return 0
  else
    echo "✗ $name: FAILED (expected $expected_status)"
    FAILED=$((FAILED + 1))
    return 1
  fi
}

echo "Running smoke tests..."
echo ""

# Test health endpoints
echo "Testing health endpoints..."
test_endpoint "RoomDirectory /healthz" "http://localhost:8085/healthz"
test_endpoint "PolyCore /healthz" "http://localhost:8081/healthz"
test_endpoint "EdgeRelay /healthz" "http://localhost:8082/healthz"
test_endpoint "EdgePop /healthz" "http://localhost:8083/healthz"
test_endpoint "EdgeGate /healthz" "http://localhost:8080/healthz"
test_endpoint "StreamCaster /healthz" "http://localhost:8084/healthz"
test_endpoint "Admin API /healthz" "http://localhost:8090/healthz"
echo ""

# Test readiness endpoints
echo "Testing readiness endpoints..."
test_endpoint "RoomDirectory /readyz" "http://localhost:8085/readyz"
test_endpoint "PolyCore /readyz" "http://localhost:8081/readyz"
test_endpoint "EdgeRelay /readyz" "http://localhost:8082/readyz"
test_endpoint "EdgePop /readyz" "http://localhost:8083/readyz"
test_endpoint "EdgeGate /readyz" "http://localhost:8080/readyz"
test_endpoint "StreamCaster /readyz" "http://localhost:8084/readyz"
test_endpoint "Admin API /readyz" "http://localhost:8090/readyz"
echo ""

# Test admin API graph endpoint
echo "Testing Admin API graph endpoint..."
GRAPH_RESPONSE=$(curl -sf "http://localhost:8090/api/v1/graph" || echo "")
if [ -z "$GRAPH_RESPONSE" ]; then
  echo "✗ Admin API /api/v1/graph: FAILED (no response)"
  FAILED=$((FAILED + 1))
else
  # Check if response has nodes array
  NODE_COUNT=$(echo "$GRAPH_RESPONSE" | jq -r '.nodes | length' 2>/dev/null || echo "0")
  if [ "$NODE_COUNT" -ge 5 ]; then
    echo "✓ Admin API /api/v1/graph: OK (found $NODE_COUNT nodes)"
    PASSED=$((PASSED + 1))
    
    # Check for expected service types
    EXPECTED_TYPES=("roomdirectory" "polycore" "edgerelay" "edgepop" "admin-api")
    FOUND_TYPES=0
    for type in "${EXPECTED_TYPES[@]}"; do
      if echo "$GRAPH_RESPONSE" | jq -r '.nodes[].service_type' 2>/dev/null | grep -qi "$type"; then
        FOUND_TYPES=$((FOUND_TYPES + 1))
      fi
    done
    
    if [ $FOUND_TYPES -ge 4 ]; then
      echo "✓ Admin API graph contains expected service types: OK"
      PASSED=$((PASSED + 1))
    else
      echo "✗ Admin API graph missing expected service types: FAILED (found $FOUND_TYPES/5)"
      FAILED=$((FAILED + 1))
    fi
  else
    echo "✗ Admin API /api/v1/graph: FAILED (only $NODE_COUNT nodes, expected >= 5)"
    FAILED=$((FAILED + 1))
  fi
fi
echo ""

# Wait 10s and re-check graph to ensure heartbeats work
echo "Waiting 10s to verify heartbeats..."
sleep 10

GRAPH_RESPONSE2=$(curl -sf "http://localhost:8090/api/v1/graph" || echo "")
if [ -n "$GRAPH_RESPONSE2" ]; then
  NODE_COUNT2=$(echo "$GRAPH_RESPONSE2" | jq -r '.nodes | length' 2>/dev/null || echo "0")
  if [ "$NODE_COUNT2" -ge 5 ]; then
    echo "✓ Graph persistence check: OK (still $NODE_COUNT2 nodes after 10s)"
    PASSED=$((PASSED + 1))
  else
    echo "✗ Graph persistence check: FAILED (nodes dropped to $NODE_COUNT2)"
    FAILED=$((FAILED + 1))
  fi
else
  echo "✗ Graph persistence check: FAILED (no response)"
  FAILED=$((FAILED + 1))
fi
echo ""

# Summary
echo "=========================================="
echo "Smoke test summary:"
echo "  Passed: $PASSED"
echo "  Failed: $FAILED"
echo "=========================================="

if [ $FAILED -gt 0 ]; then
  exit 1
fi

exit 0
