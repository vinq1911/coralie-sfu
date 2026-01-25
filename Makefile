# Coralie SFU Workdir Root Makefile
# Purpose: Orchestrates builds, runs, Docker operations, and Kubernetes deployments for all services.
# Key responsibilities:
#   - Load environment variables from .env or .env.example
#   - Provide unified targets for all services
#   - Coordinate docker-compose operations
#   - Manage Kubernetes deployments via Kustomize
# If you are an AI agent: This file must stay in sync with service Makefiles and docker-compose.yaml.
#   When adding new services, update SERVICES variable and all service-specific targets.

SERVICES := edgegate polycore edgerelay edgepop streamcaster roomdirectory
ADMIN_UI_DIR := submodules/admin-ui
HACK_WEBRTC_DIR := hack/webrtc-test
HACK_WEBRTC_PORT ?= 5173
VERSION := $(shell cat VERSION 2>/dev/null || echo "0.1.0")

# Load .env if present, otherwise use .env.example for defaults
-include .env
ifndef DOCKER_REGISTRY
  include .env.example
endif

DOCKER_REGISTRY ?= reg.r.lastbot.com
DOCKER_TAG ?= $(VERSION)
K8S_NAMESPACE ?= coralie-sfu
K8S_CONTEXT ?= default

.PHONY: help
help: ## Show this help message
	@echo "Coralie SFU Workdir - Available targets:"
	@echo ""
	@awk 'BEGIN {FS = ":.*?## "}; /^[a-zA-Z_-]+:.*?## / {printf "  \033[36m%-25s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

.PHONY: submodules-init
submodules-init: ## Print git submodule add commands (placeholder URLs)
	@echo "To initialize submodules, run these commands:"
	@echo ""
	@echo "git submodule add https://github.com/yourorg/coralie-sfu-edgegate.git submodules/edgegate"
	@echo "git submodule add https://github.com/yourorg/coralie-sfu-polycore.git submodules/polycore"
	@echo "git submodule add https://github.com/yourorg/coralie-sfu-edgerelay.git submodules/edgerelay"
	@echo "git submodule add https://github.com/yourorg/coralie-sfu-edgepop.git submodules/edgepop"
	@echo "git submodule add https://github.com/yourorg/coralie-sfu-streamcaster.git submodules/streamcaster"
	@echo "git submodule add https://github.com/yourorg/coralie-sfu-roomdirectory.git submodules/roomdirectory"

# Build targets
.PHONY: build-all
build-all: $(addprefix build-,$(SERVICES)) ## Build all services

.PHONY: build-%
build-%: ## Build a specific service (e.g., make build-edgegate)
	@echo "Building $*..."
	@$(MAKE) -C submodules/$* build

# Run targets
.PHONY: dev-reload
dev-reload: docker-build-all ## Rebuild and restart all docker-compose services with latest images
	@echo "Rebuilding and restarting all services..."
	docker-compose up -d --force-recreate
	@echo "All services reloaded with latest images"

# Dev orchestration targets
.PHONY: dev-up
dev-up: ## Start all services via docker-compose and wait for readiness
	@if [ ! -f scripts/dev/up.sh ]; then \
		echo "Error: scripts/dev/up.sh not found"; \
		exit 1; \
	fi
	@./scripts/dev/up.sh

.PHONY: dev-down
dev-down: ## Stop all services cleanly via docker-compose
	@if [ ! -f scripts/dev/down.sh ]; then \
		echo "Error: scripts/dev/down.sh not found"; \
		exit 1; \
	fi
	@./scripts/dev/down.sh

.PHONY: dev-logs
dev-logs: ## Tail docker-compose logs for all services
	docker-compose logs -f

.PHONY: smoke
smoke: ## Run smoke tests to validate all services are healthy
	@if [ ! -f scripts/dev/smoke.sh ]; then \
		echo "Error: scripts/dev/smoke.sh not found"; \
		exit 1; \
	fi
	@./scripts/dev/smoke.sh

.PHONY: run-dev
run-dev: ## Run all services as local processes (for development)
	@./hack/run-dev.sh

.PHONY: run-%
run-%: ## Run a specific service locally (e.g., make run-edgegate)
	@$(MAKE) -C submodules/$* run

# Dev targets (hot reload with air)
.PHONY: dev-%
dev-%: ## Run a specific service with hot reload (e.g., make dev-edgegate)
	@$(MAKE) -C submodules/$* dev

.PHONY: dev-all
dev-all: ## Print instructions for running all services in dev mode
	@echo "To run all services in dev mode, use one of these options:"
	@echo ""
	@echo "Option 1: Use tmux (if available)"
	@echo "  tmux new-session -d -s coralie-sfu"
	@for svc in $(SERVICES); do \
		echo "  tmux new-window -t coralie-sfu -n $$svc 'make dev-$$svc'"; \
	done
	@echo "  tmux attach -t coralie-sfu"
	@echo ""
	@echo "Option 2: Run in separate terminals"
	@for svc in $(SERVICES); do \
		echo "  Terminal $$svc: make dev-$$svc"; \
	done
	@echo ""
	@echo "Option 3: Use docker-compose for full stack"
	@echo "  make dev-up"

# Docker targets
.PHONY: docker-build-all
docker-build-all: $(addprefix docker-build-,$(SERVICES)) ## Build Docker images for all services

.PHONY: docker-build-%
docker-build-%: ## Build Docker image for a service (e.g., make docker-build-edgegate)
	@echo "Building Docker image for $*..."
	@if [ -z "$(DOCKER_REGISTRY)" ]; then \
		echo "Error: DOCKER_REGISTRY not set"; \
		exit 1; \
	fi
	@if [ -z "$(DOCKER_TAG)" ]; then \
		echo "Error: DOCKER_TAG not set"; \
		exit 1; \
	fi
	docker build -f submodules/$*/Dockerfile -t $(DOCKER_REGISTRY)/coralie-sfu-$*:$(DOCKER_TAG) .

.PHONY: docker-push-all
docker-push-all: $(addprefix docker-push-,$(SERVICES)) ## Push Docker images for all services

.PHONY: docker-push-%
docker-push-%: ## Push Docker image for a service (e.g., make docker-push-edgegate)
	@echo "Pushing Docker image for $*..."
	@$(MAKE) -C submodules/$* docker-push \
		DOCKER_REGISTRY=$(DOCKER_REGISTRY) \
		DOCKER_TAG=$(DOCKER_TAG)

# Kill targets
.PHONY: kill-all
kill-all: $(addprefix kill-,$(SERVICES)) kill-admin-ui kill-webrtc-test ## Kill all running local service instances and UI servers
	@echo "All services killed"

.PHONY: kill-%
kill-%: ## Kill a specific service (e.g., make kill-edgegate)
	@$(MAKE) -C submodules/$* kill || true

# Kubernetes targets
.PHONY: k8s-apply-all
k8s-apply-all: ## Apply all services to Kubernetes (base)
	kubectl --context=$(K8S_CONTEXT) apply -k deploy/k8s/base

.PHONY: k8s-apply-%
k8s-apply-%: ## Apply a specific service to Kubernetes (base) (e.g., make k8s-apply-edgegate)
	kubectl --context=$(K8S_CONTEXT) apply -k deploy/k8s/base/$*

.PHONY: k8s-dev-apply-all
k8s-dev-apply-all: ## Apply all services to Kubernetes (dev overlay)
	kubectl --context=$(K8S_CONTEXT) apply -k deploy/k8s/overlays/dev

.PHONY: k8s-dev-apply-%
k8s-dev-apply-%: ## Apply a specific service to Kubernetes (dev overlay) (e.g., make k8s-dev-apply-edgegate)
	kubectl --context=$(K8S_CONTEXT) apply -k deploy/k8s/overlays/dev -k deploy/k8s/base/$*

# Utility targets
.PHONY: fmt
fmt: ## Format all Go code
	@for svc in $(SERVICES); do \
		echo "Formatting $$svc..."; \
		$(MAKE) -C submodules/$$svc fmt || true; \
	done

.PHONY: test
test: ## Run tests for all services
	@for svc in $(SERVICES); do \
		echo "Testing $$svc..."; \
		$(MAKE) -C submodules/$$svc test || true; \
	done

.PHONY: gen
gen: ## Generate code (proto, etc.) - best effort, won't fail if tools missing
	@if command -v protoc >/dev/null 2>&1; then \
		./hack/gen-proto.sh || true; \
	else \
		echo "protoc not found, skipping proto generation"; \
	fi

.PHONY: diagrams
diagrams: ## Render Mermaid diagrams to SVG (best effort, prints install instructions if tools missing)
	@mkdir -p docs/diagrams/rendered
	@if command -v npx >/dev/null 2>&1; then \
		echo "Rendering diagrams with npx..."; \
		for file in docs/diagrams/*.mmd; do \
			if [ -f "$$file" ]; then \
				output="docs/diagrams/rendered/$$(basename $$file .mmd).svg"; \
				echo "  Rendering $$file -> $$output"; \
				npx --yes @mermaid-js/mermaid-cli -i "$$file" -o "$$output" 2>/dev/null || echo "    Warning: Failed to render $$file"; \
			fi; \
		done; \
		echo "Diagrams rendered to docs/diagrams/rendered/"; \
	elif command -v docker >/dev/null 2>&1; then \
		echo "Rendering diagrams with Docker..."; \
		for file in docs/diagrams/*.mmd; do \
			if [ -f "$$file" ]; then \
				output="docs/diagrams/rendered/$$(basename $$file .mmd).svg"; \
				echo "  Rendering $$file -> $$output"; \
				docker run --rm -v "$$(pwd):/data" minlag/mermaid-cli -i "/data/$$file" -o "/data/$$output" 2>/dev/null || echo "    Warning: Failed to render $$file"; \
			fi; \
		done; \
		echo "Diagrams rendered to docs/diagrams/rendered/"; \
	else \
		echo "Mermaid CLI not found. Install one of:"; \
		echo "  - Node.js: npx @mermaid-js/mermaid-cli (no install needed)"; \
		echo "  - Docker: docker pull minlag/mermaid-cli"; \
		echo ""; \
		echo "Or use Mermaid Live Editor: https://mermaid.live/"; \
		echo "Source files are in docs/diagrams/*.mmd"; \
	fi

.PHONY: run-admin-ui
run-admin-ui: ## Run admin UI dev server
	@if [ ! -d "$(ADMIN_UI_DIR)" ]; then \
		echo "Error: $(ADMIN_UI_DIR) not found"; \
		exit 1; \
	fi
	@cd $(ADMIN_UI_DIR) && npm install && npm run dev

.PHONY: kill-admin-ui
kill-admin-ui: ## Kill admin UI dev server (best-effort, may require manual kill)
	@echo "Attempting to kill admin UI dev server..."
	@pkill -f "vite.*admin-ui" || true
	@echo "Note: If process still running, manually kill with: pkill -f vite"

# WebRTC test client targets
.PHONY: webrtc-test-install
webrtc-test-install: ## Install dependencies for WebRTC test client
	@if [ ! -d "$(HACK_WEBRTC_DIR)" ]; then \
		echo "Error: $(HACK_WEBRTC_DIR) not found"; \
		exit 1; \
	fi
	@if [ ! -f "$(HACK_WEBRTC_DIR)/package.json" ]; then \
		echo "Error: $(HACK_WEBRTC_DIR)/package.json not found"; \
		echo "The WebRTC test client needs to be initialized with package.json"; \
		exit 1; \
	fi
	@echo "Installing WebRTC test client dependencies..."
	@if command -v pnpm >/dev/null 2>&1; then \
		cd $(HACK_WEBRTC_DIR) && pnpm install; \
	else \
		cd $(HACK_WEBRTC_DIR) && npm install; \
	fi

.PHONY: webrtc-test-dev
webrtc-test-dev: ## Run WebRTC test client dev server (port: HACK_WEBRTC_PORT, default 5173)
	@if [ ! -d "$(HACK_WEBRTC_DIR)" ]; then \
		echo "Error: $(HACK_WEBRTC_DIR) not found"; \
		exit 1; \
	fi
	@if [ ! -f "$(HACK_WEBRTC_DIR)/package.json" ]; then \
		echo "Error: $(HACK_WEBRTC_DIR)/package.json not found"; \
		echo "The WebRTC test client needs to be initialized with package.json"; \
		exit 1; \
	fi
	@echo "Starting WebRTC test client dev server on port $(HACK_WEBRTC_PORT)..."
	@if command -v pnpm >/dev/null 2>&1; then \
		cd $(HACK_WEBRTC_DIR) && pnpm dev --host --port $(HACK_WEBRTC_PORT); \
	else \
		cd $(HACK_WEBRTC_DIR) && npm run dev -- --host --port $(HACK_WEBRTC_PORT); \
	fi

.PHONY: webrtc-test-build
webrtc-test-build: ## Build WebRTC test client production bundle
	@if [ ! -d "$(HACK_WEBRTC_DIR)" ]; then \
		echo "Error: $(HACK_WEBRTC_DIR) not found"; \
		exit 1; \
	fi
	@if [ ! -f "$(HACK_WEBRTC_DIR)/package.json" ]; then \
		echo "Error: $(HACK_WEBRTC_DIR)/package.json not found"; \
		echo "The WebRTC test client needs to be initialized with package.json"; \
		exit 1; \
	fi
	@echo "Building WebRTC test client..."
	@if command -v pnpm >/dev/null 2>&1; then \
		cd $(HACK_WEBRTC_DIR) && pnpm build; \
	else \
		cd $(HACK_WEBRTC_DIR) && npm run build; \
	fi

.PHONY: webrtc-test-preview
webrtc-test-preview: ## Preview WebRTC test client production bundle (port: HACK_WEBRTC_PORT, default 5173)
	@if [ ! -d "$(HACK_WEBRTC_DIR)" ]; then \
		echo "Error: $(HACK_WEBRTC_DIR) not found"; \
		exit 1; \
	fi
	@if [ ! -f "$(HACK_WEBRTC_DIR)/package.json" ]; then \
		echo "Error: $(HACK_WEBRTC_DIR)/package.json not found"; \
		echo "The WebRTC test client needs to be initialized with package.json"; \
		exit 1; \
	fi
	@echo "Previewing WebRTC test client on port $(HACK_WEBRTC_PORT)..."
	@if command -v pnpm >/dev/null 2>&1; then \
		cd $(HACK_WEBRTC_DIR) && pnpm preview --host --port $(HACK_WEBRTC_PORT); \
	else \
		cd $(HACK_WEBRTC_DIR) && npm run preview -- --host --port $(HACK_WEBRTC_PORT); \
	fi

.PHONY: webrtc-test-clean
webrtc-test-clean: ## Clean WebRTC test client artifacts (node_modules, dist)
	@if [ ! -d "$(HACK_WEBRTC_DIR)" ]; then \
		echo "Error: $(HACK_WEBRTC_DIR) not found"; \
		exit 1; \
	fi
	@echo "Cleaning WebRTC test client..."
	@rm -rf $(HACK_WEBRTC_DIR)/node_modules $(HACK_WEBRTC_DIR)/dist

.PHONY: kill-webrtc-test
kill-webrtc-test: ## Kill WebRTC test client dev server (best-effort)
	@echo "Attempting to kill WebRTC test client dev server..."
	@pkill -f "vite.*hack/webrtc-test" || pkill -f "vite.*5173" || true
	@echo "Note: If process still running, manually kill with: pkill -f vite"

.PHONY: clean
clean: ## Clean build artifacts
	@for svc in $(SERVICES); do \
		$(MAKE) -C submodules/$$svc clean || true; \
	done
	@rm -rf .run
	@if [ -d "$(ADMIN_UI_DIR)" ]; then \
		cd $(ADMIN_UI_DIR) && rm -rf node_modules dist .capacitor || true; \
	fi
	@if [ -d "$(HACK_WEBRTC_DIR)" ]; then \
		rm -rf $(HACK_WEBRTC_DIR)/node_modules $(HACK_WEBRTC_DIR)/dist || true; \
	fi