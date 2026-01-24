#!/bin/bash
# Purpose: Add extra service instances for testing UI scalability
# Usage: ./scripts/dev/add-extra-services.sh
# If you are an AI agent: Keep script safe, documented, and idempotent.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

cd "$REPO_ROOT"

# Load environment variables
if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
fi

DOCKER_REGISTRY="${DOCKER_REGISTRY:-reg.r.lastbot.com}"
DOCKER_TAG="${DOCKER_TAG:-0.1.0}"

# Auto-detect network name (docker-compose creates networks with project prefix)
NETWORK=$(docker network ls --format '{{.Name}}' | grep -E 'coralie-sfu.*_coralie-sfu$|^coralie-sfu$' | head -1)

# Fallback to common network name
if [ -z "$NETWORK" ]; then
  NETWORK="coralie-sfu-workdir_coralie-sfu"
fi

# Verify network exists
if ! docker network inspect "$NETWORK" >/dev/null 2>&1; then
  echo "Error: Network '$NETWORK' does not exist. Please start services with 'make dev-up' first."
  exit 1
fi

echo "Using network: $NETWORK"

# Function to check if container exists
container_exists() {
  docker ps -a --format '{{.Names}}' | grep -q "^$1$"
}

# Function to start extra polycore instance
start_polycore() {
  local instance_num=$1
  local container_name="polycore-${instance_num}"
  # Use port range 8100+ to avoid conflicts with base services (8080-8090)
  # instance_num 2 -> port 8100, instance_num 3 -> port 8110, etc.
  local http_port=$((8100 + (instance_num - 2) * 10))
  local grpc_port=$((9100 + (instance_num - 2) * 10))
  
  if container_exists "$container_name"; then
    echo "  ✓ $container_name already exists, skipping"
    return
  fi
  
  echo "  → Starting $container_name (HTTP: $http_port, gRPC: $grpc_port)..."
  docker run -d \
    --name "$container_name" \
    --network "$NETWORK" \
    -p "${http_port}:8081" \
    -p "${grpc_port}:9092" \
    -e HTTP_PORT=8081 \
    -e GRPC_PORT=9092 \
    -e ROOM_ID="${ROOM_ID:-room-1}" \
    -e ROOMDIRECTORY_ADDR=roomdirectory:9090 \
    -e CONTROL_ADDR=roomdirectory:9090 \
    -e INSTANCE_NODE_ID="polycore-${instance_num}" \
    -e INSTANCE_DOMAIN_ID="${INSTANCE_DOMAIN_ID:-datacenter-1}" \
    -e OWNER_ID="polycore-${instance_num}" \
    -e DEV_MODE="${DEV_MODE:-0}" \
    -e LOG_LEVEL="${LOG_LEVEL:-info}" \
    -e RUN_WRITE_PID=0 \
    -e VERSION="${VERSION:-0.1.0}" \
    "${DOCKER_REGISTRY}/coralie-sfu-polycore:${DOCKER_TAG}"
}

# Function to start extra edgerelay instance
start_edgerelay() {
  local instance_num=$1
  local container_name="edgerelay-${instance_num}"
  # Use port range 8100+ to avoid conflicts with base services (8080-8090)
  # instance_num 2 -> port 8101, instance_num 3 -> port 8111, etc.
  # UDP ports: base edgerelay uses 50000-50100, so start extra from 50200+
  local http_port=$((8101 + (instance_num - 2) * 10))
  local grpc_port=$((9101 + (instance_num - 2) * 10))
  local udp_start=$((50200 + (instance_num - 2) * 100))
  local udp_end=$((50299 + (instance_num - 2) * 100))
  
  if container_exists "$container_name"; then
    echo "  ✓ $container_name already exists, skipping"
    return
  fi
  
  echo "  → Starting $container_name (HTTP: $http_port, gRPC: $grpc_port, UDP: $udp_start-$udp_end)..."
  docker run -d \
    --name "$container_name" \
    --network "$NETWORK" \
    -p "${http_port}:8082" \
    -p "${grpc_port}:9091" \
    -p "${udp_start}-${udp_end}:50000-50099/udp" \
    -e HTTP_PORT=8082 \
    -e GRPC_PORT=9091 \
    -e ROOMDIRECTORY_ADDR=roomdirectory:9090 \
    -e CONTROL_ADDR=roomdirectory:9090 \
    -e INSTANCE_NODE_ID="edgerelay-${instance_num}" \
    -e INSTANCE_DOMAIN_ID="${INSTANCE_DOMAIN_ID:-datacenter-1}" \
    -e POLYCORE_ADDR=polycore:9092 \
    -e DEV_MODE="${DEV_MODE:-0}" \
    -e LOG_LEVEL="${LOG_LEVEL:-info}" \
    -e RUN_WRITE_PID=0 \
    -e VERSION="${VERSION:-0.1.0}" \
    "${DOCKER_REGISTRY}/coralie-sfu-edgerelay:${DOCKER_TAG}"
}

# Function to start extra edgepop instance
start_edgepop() {
  local instance_num=$1
  local container_name="edgepop-${instance_num}"
  # Use port range 8100+ to avoid conflicts with base services (8080-8090)
  # instance_num 2 -> port 8102, instance_num 3 -> port 8112, etc.
  local http_port=$((8102 + (instance_num - 2) * 10))
  
  if container_exists "$container_name"; then
    echo "  ✓ $container_name already exists, skipping"
    return
  fi
  
  echo "  → Starting $container_name (HTTP: $http_port)..."
  docker run -d \
    --name "$container_name" \
    --network "$NETWORK" \
    -p "${http_port}:8083" \
    -e HTTP_PORT=8083 \
    -e ROOMDIRECTORY_ADDR=roomdirectory:9090 \
    -e CONTROL_ADDR=roomdirectory:9090 \
    -e INSTANCE_NODE_ID="edgepop-${instance_num}" \
    -e INSTANCE_DOMAIN_ID="${INSTANCE_DOMAIN_ID:-datacenter-1}" \
    -e DEV_MODE="${DEV_MODE:-0}" \
    -e LOG_LEVEL="${LOG_LEVEL:-info}" \
    -e RUN_WRITE_PID=0 \
    -e VERSION="${VERSION:-0.1.0}" \
    "${DOCKER_REGISTRY}/coralie-sfu-edgepop:${DOCKER_TAG}"
}

# Function to start extra streamcaster instance
start_streamcaster() {
  local instance_num=$1
  local container_name="streamcaster-${instance_num}"
  # Use port range 8100+ to avoid conflicts with base services (8080-8090)
  # instance_num 2 -> port 8103, instance_num 3 -> port 8113, etc.
  local http_port=$((8103 + (instance_num - 2) * 10))
  
  if container_exists "$container_name"; then
    echo "  ✓ $container_name already exists, skipping"
    return
  fi
  
  echo "  → Starting $container_name (HTTP: $http_port)..."
  docker run -d \
    --name "$container_name" \
    --network "$NETWORK" \
    -p "${http_port}:8084" \
    -e HTTP_PORT=8084 \
    -e ROOMDIRECTORY_ADDR=roomdirectory:9090 \
    -e CONTROL_ADDR=roomdirectory:9090 \
    -e INSTANCE_NODE_ID="streamcaster-${instance_num}" \
    -e INSTANCE_DOMAIN_ID="${INSTANCE_DOMAIN_ID:-datacenter-1}" \
    -e DEV_MODE="${DEV_MODE:-0}" \
    -e LOG_LEVEL="${LOG_LEVEL:-info}" \
    -e RUN_WRITE_PID=0 \
    -e VERSION="${VERSION:-0.1.0}" \
    "${DOCKER_REGISTRY}/coralie-sfu-streamcaster:${DOCKER_TAG}"
}

echo "Adding extra service instances for UI testing..."
echo ""

# Add 2 extra polycore instances (polycore-2, polycore-3)
echo "PolyCore instances:"
for i in 2 3; do
  start_polycore "$i"
done

# Add 2 extra edgerelay instances (edgerelay-2, edgerelay-3)
echo ""
echo "EdgeRelay instances:"
for i in 2 3; do
  start_edgerelay "$i"
done

# Add 2 extra edgepop instances (edgepop-2, edgepop-3)
echo ""
echo "EdgePop instances:"
for i in 2 3; do
  start_edgepop "$i"
done

# Add 2 extra streamcaster instances (streamcaster-2, streamcaster-3)
echo ""
echo "StreamCaster instances:"
for i in 2 3; do
  start_streamcaster "$i"
done

echo ""
echo "✓ Extra service instances added!"
echo ""
echo "Current service instances:"
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" | grep -E "polycore|edgerelay|edgepop|streamcaster" || true
echo ""
echo "To remove these extra instances, run: ./scripts/dev/remove-extra-services.sh"
