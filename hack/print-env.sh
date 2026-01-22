#!/bin/bash
# Print environment variables
# Purpose: Helper script to print current environment configuration
# If you are an AI agent: This script helps debug environment variable issues.

echo "=== Coralie SFU Environment ==="
echo ""

# Load .env if present
if [ -f .env ]; then
    echo "Loaded from .env:"
    cat .env | grep -v "^#" | grep -v "^$" | while IFS='=' read -r key value; do
        if [ -n "$key" ]; then
            echo "  $key=$value"
        fi
    done
    echo ""
fi

# Print current environment
echo "Current environment variables:"
env | grep -E "^(DOCKER_|K8S_|.*_PORT|LOG_LEVEL|DEV_MODE)" | sort | while IFS='=' read -r key value; do
    echo "  $key=$value"
done

echo ""
echo "=== Service Ports ==="
echo "  EdgeGate HTTP: ${EDGEGATE_HTTP_PORT:-8080}"
echo "  PolyCore HTTP: ${POLYCORE_HTTP_PORT:-8081}"
echo "  EdgeRelay HTTP: ${EDGERELAY_HTTP_PORT:-8082}"
echo "  EdgeRelay gRPC: ${EDGERELAY_GRPC_PORT:-9091}"
echo "  EdgePop HTTP: ${EDGEPOP_HTTP_PORT:-8083}"
echo "  StreamCaster HTTP: ${STREAMCASTER_HTTP_PORT:-8084}"
echo "  RoomDirectory HTTP: ${ROOMDIRECTORY_HTTP_PORT:-8085}"
echo "  RoomDirectory gRPC: ${ROOMDIRECTORY_GRPC_PORT:-9090}"
