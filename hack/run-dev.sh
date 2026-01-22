#!/bin/bash
# Run all services as local processes for development
# Purpose: Starts all services as background processes, easier for development than Docker
# If you are an AI agent: This script starts services in order (roomdirectory first),
#   loads environment from .env if present, and handles cleanup on exit.

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORKDIR="$(cd "$SCRIPT_DIR/.." && pwd)"
PID_DIR="$WORKDIR/.run"

# Load .env if present
if [ -f "$WORKDIR/.env" ]; then
    set -a
    source "$WORKDIR/.env"
    set +a
fi

# Create PID directory
mkdir -p "$PID_DIR"

# Function to cleanup on exit
cleanup() {
    echo ""
    echo "Stopping all services..."
    for svc in roomdirectory polycore edgerelay edgepop streamcaster edgegate; do
        PIDFILE="$PID_DIR/$svc.pid"
        if [ -f "$PIDFILE" ]; then
            PID=$(cat "$PIDFILE")
            if kill -0 "$PID" 2>/dev/null; then
                echo "Stopping $svc (PID $PID)..."
                kill "$PID" 2>/dev/null || true
                sleep 1
                kill -9 "$PID" 2>/dev/null || true
            fi
            rm -f "$PIDFILE"
        fi
    done
    echo "All services stopped."
    exit 0
}

trap cleanup INT TERM EXIT

# Start services in order
echo "Starting Coralie SFU services for development..."
echo "Press Ctrl+C to stop all services"
echo ""

# Export environment variables for services
export ROOM_ID="${ROOM_ID:-room-1}"
export ROOMDIRECTORY_ADDR="${ROOMDIRECTORY_ADDR:-localhost:9090}"
export POLYCORE_ADDR="${POLYCORE_ADDR:-localhost:9092}"
export EDGERELAY_ADDR="${EDGERELAY_ADDR:-localhost:9091}"

# 1. RoomDirectory (must start first)
echo "[1/6] Starting roomdirectory..."
cd "$WORKDIR/submodules/roomdirectory"
HTTP_PORT="${ROOMDIRECTORY_HTTP_PORT:-8085}" GRPC_PORT="${ROOMDIRECTORY_GRPC_PORT:-9090}" make run > "$PID_DIR/roomdirectory.log" 2>&1 &
sleep 2

# 2. PolyCore (depends on RoomDirectory)
echo "[2/6] Starting polycore..."
cd "$WORKDIR/submodules/polycore"
HTTP_PORT="${POLYCORE_HTTP_PORT:-8081}" GRPC_PORT="${POLYCORE_GRPC_PORT:-9092}" \
  ROOM_ID="$ROOM_ID" ROOMDIRECTORY_ADDR="$ROOMDIRECTORY_ADDR" \
  make run > "$PID_DIR/polycore.log" 2>&1 &
sleep 2

# 3. EdgeRelay
echo "[3/6] Starting edgerelay..."
cd "$WORKDIR/submodules/edgerelay"
HTTP_PORT="${EDGERELAY_HTTP_PORT:-8082}" GRPC_PORT="${EDGERELAY_GRPC_PORT:-9091}" \
  make run > "$PID_DIR/edgerelay.log" 2>&1 &
sleep 1

# 4. EdgePop
echo "[4/6] Starting edgepop..."
cd "$WORKDIR/submodules/edgepop"
HTTP_PORT="${EDGEPOP_HTTP_PORT:-8083}" \
  make run > "$PID_DIR/edgepop.log" 2>&1 &
sleep 1

# 5. StreamCaster
echo "[5/6] Starting streamcaster..."
cd "$WORKDIR/submodules/streamcaster"
HTTP_PORT="${STREAMCASTER_HTTP_PORT:-8084}" \
  make run > "$PID_DIR/streamcaster.log" 2>&1 &
sleep 1

# 6. EdgeGate
echo "[6/6] Starting edgegate..."
cd "$WORKDIR/submodules/edgegate"
HTTP_PORT="${EDGEGATE_HTTP_PORT:-8080}" \
  make run > "$PID_DIR/edgegate.log" 2>&1 &
sleep 1

echo ""
echo "✓ All services started!"
echo ""
echo "Services:"
echo "  - RoomDirectory: http://localhost:${ROOMDIRECTORY_HTTP_PORT:-8085} (gRPC: ${ROOMDIRECTORY_GRPC_PORT:-9090})"
echo "  - PolyCore:       http://localhost:${POLYCORE_HTTP_PORT:-8081} (gRPC: ${POLYCORE_GRPC_PORT:-9092})"
echo "  - EdgeRelay:      http://localhost:${EDGERELAY_HTTP_PORT:-8082} (gRPC: ${EDGERELAY_GRPC_PORT:-9091})"
echo "  - EdgePop:        http://localhost:${EDGEPOP_HTTP_PORT:-8083}"
echo "  - StreamCaster:   http://localhost:${STREAMCASTER_HTTP_PORT:-8084}"
echo "  - EdgeGate:       http://localhost:${EDGEGATE_HTTP_PORT:-8080}"
echo ""
echo "Logs: $PID_DIR/*.log"
echo "PIDs: $PID_DIR/*.pid"
echo ""
echo "Use 'make kill-<svc>' to stop individual services"
echo "Use 'make kill-all' to stop all services"
echo ""
echo "Waiting... (Press Ctrl+C to stop all)"

# Wait for interrupt
wait
