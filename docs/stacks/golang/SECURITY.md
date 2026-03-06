# Go Security Guide

## Authentication Flow

```
Client                EdgeGate
  |-- GET /auth/nonce -->|
  |<-- nonce ------------|
  |                      |
  |-- Sign(nonce, Ed25519 privkey)
  |                      |
  |-- POST /auth/token -->|
  |   {nonce, sig, room} |
  |<-- JWT --------------|
  |                      |
  |-- WS /ws?token=JWT ->|
  |   (WebRTC signaling)  |
```

- CLI tool for testing: `cmd/coralie-sfu-cli` (keygen, sign, auth nonce, auth token)
- Auth packages shared between CLI and EdgeGate

## Crypto

| Usage | Algorithm | Library |
|-------|-----------|---------|
| Identity keypair | Ed25519 | `crypto/ed25519` (stdlib) |
| Challenge signing | Ed25519 | `crypto/ed25519` (stdlib) |
| JWT tokens | HMAC or Ed25519 | Service-internal |
| WebRTC media | DTLS 1.2 + SRTP | Pion (`pion/dtls/v3`, `pion/srtp/v3`) |

## Secure Build

```dockerfile
# Static binary, no CGO
RUN CGO_ENABLED=0 GOOS=linux go build -o /bin/<service> ./cmd/<service>

# Distroless runtime (no shell, no package manager)
FROM gcr.io/distroless/base-debian12:nonroot
```

## Network Security Checklist

- [ ] Internal gRPC: plan mTLS for production
- [ ] WebRTC: DTLS/SRTP mandatory (Pion default)
- [ ] Admin API: configure `ADMIN_AUTH_MODE` (not `none` in prod)
- [ ] CORS: restrict `CORS_ORIGINS` to known domains
- [ ] K8s NetworkPolicies: restrict per-service ingress/egress

## Input Validation

- Validate room IDs, participant names at API boundary
- JWT claims: check expiry, issuer, audience
- gRPC: use proto validation (`buf.build/go/protovalidate`)
- WebSocket: validate message types before processing

## Secrets

| Secret | Storage | Never Commit |
|--------|---------|-------------|
| `GITHUB_TOKEN` | `.env` | `.env` is gitignored |
| `LIVEKIT_API_KEY` | Docker env / `.env` | Yes |
| `LIVEKIT_API_SECRET` | Docker env / `.env` | Yes |
| K8s secrets | Kustomize overlays | Yes |
