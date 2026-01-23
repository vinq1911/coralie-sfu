# Makefile for admin-api service

.PHONY: build run test clean help

BINARY_NAME := admin-api
MAIN_PACKAGE := ./cmd/admin-api

help: ## Show this help message
	@echo 'Usage: make [target]'
	@echo ''
	@echo 'Available targets:'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  %-15s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

build: ## Build the binary
	@echo "Building $(BINARY_NAME)..."
	@go build -o bin/$(BINARY_NAME) $(MAIN_PACKAGE)

run: build ## Build and run the service
	@echo "Running $(BINARY_NAME)..."
	@./bin/$(BINARY_NAME)

test: ## Run tests
	@go test ./...

clean: ## Remove build artifacts
	@rm -rf bin/
	@rm -rf .run/
