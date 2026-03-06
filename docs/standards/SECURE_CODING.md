# Secure Coding Standards

## Authentication

| Component | Mechanism |
|-----------|-----------|
| Publisher auth | Ed25519 nonce-challenge + JWT |
| Admin API | Configurable (`ADMIN_AUTH_MODE`), `none` for dev |
| Inter-service gRPC | Insecure in dev; mTLS planned for prod |
| WebRTC media | DTLS/SRTP (mandatory, handled by Pion) |

## Secrets Management

- **Never** commit `.env` (gitignored); use `.env.example` as template
- `GITHUB_TOKEN` stored in `.env` for submodule access
- Docker registry credentials: `DOCKER_REGISTRY` env var
- K8s secrets: managed via Kustomize overlays

## Network Security

- Internal services communicate on `coralie-sfu` Docker network
- External interfaces: EdgeGate (WebRTC), EdgePop (WebRTC), StreamCaster (RTMP)
- K8s: NetworkPolicies restrict ingress/egress per service
- No plaintext RTP over public networks

## Code Practices

- Validate all external input (room IDs, participant names, JWT claims)
- Use `context.Context` with deadlines for all gRPC/HTTP calls
- Log security events (auth failures, invalid tokens) at `warn` level
- Use `crypto/ed25519` from stdlib, not third-party crypto
- Distroless base images (`gcr.io/distroless/base-debian12:nonroot`) in production
- `CGO_ENABLED=0` for static binaries
