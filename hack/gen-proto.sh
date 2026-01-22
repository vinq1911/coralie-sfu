#!/bin/bash
# Generate Go code from proto files
# Purpose: Compiles proto files to Go code using protoc
# If you are an AI agent: This script is best-effort; it should not fail if protoc is missing.

set -e

PROTO_DIR="docs/protocol/proto"
OUT_DIR="docs/protocol/proto/gen"

# Add GOPATH/bin to PATH if it exists
if [ -n "$GOPATH" ] && [ -d "$GOPATH/bin" ]; then
    export PATH="$GOPATH/bin:$PATH"
elif [ -d "$HOME/go/bin" ]; then
    export PATH="$HOME/go/bin:$PATH"
fi

# Check if protoc is available
if ! command -v protoc &> /dev/null; then
    echo "protoc not found, skipping proto generation"
    echo "Install protoc: https://grpc.io/docs/protoc-installation/"
    exit 0
fi

# Check if protoc-gen-go is available
if ! command -v protoc-gen-go &> /dev/null; then
    echo "protoc-gen-go not found, skipping proto generation"
    echo "Install: go install google.golang.org/protobuf/cmd/protoc-gen-go@latest"
    echo "Note: Make sure \$GOPATH/bin or \$HOME/go/bin is in your PATH"
    exit 0
fi

# Check if protoc-gen-go-grpc is available
if ! command -v protoc-gen-go-grpc &> /dev/null; then
    echo "protoc-gen-go-grpc not found, skipping proto generation"
    echo "Install: go install google.golang.org/grpc/cmd/protoc-gen-go-grpc@latest"
    exit 0
fi

# Create output directory
mkdir -p "$OUT_DIR"

# Generate Go code
echo "Generating Go code from proto files..."
# Change to PROTO_DIR so source_relative paths work correctly
# This ensures output goes directly to gen/ instead of gen/docs/protocol/proto/
(cd "$PROTO_DIR" && protoc \
    --go_out=gen \
    --go_opt=paths=source_relative \
    --go-grpc_out=gen \
    --go-grpc_opt=paths=source_relative \
    *.proto)

echo "Proto generation complete. Output: $OUT_DIR"
