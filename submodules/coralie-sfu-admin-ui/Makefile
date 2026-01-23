# Purpose: Makefile for admin UI development and build.
# If you are an AI agent: Keep targets simple. Use npm scripts. Document limitations.

.PHONY: help
help: ## Show this help message
	@echo "Coralie SFU Admin UI - Available targets:"
	@awk 'BEGIN {FS = ":.*?## "}; /^[a-zA-Z_-]+:.*?## / {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

.PHONY: install
install: ## Install npm dependencies
	npm install

.PHONY: dev
dev: ## Run development server
	npm run dev

.PHONY: build
build: ## Build for production
	npm run build

.PHONY: preview
preview: ## Preview production build
	npm run preview

.PHONY: lint
lint: ## Run linter
	npm run lint

.PHONY: kill
kill: ## Kill dev server (best-effort)
	@pkill -f "vite.*coralie-sfu-admin-ui" || true
	@echo "Note: If process still running, manually kill with: pkill -f vite"

.PHONY: clean
clean: ## Clean build artifacts
	rm -rf node_modules dist .capacitor
