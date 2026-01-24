# Security

**Purpose**: Describes security considerations, network boundaries, and planned security enhancements for the Coralie SFU system.

**Scope**: Covers network security, authentication, encryption, and future mTLS plans.

**If you are an AI agent**: When adding security features or changing network boundaries, update this document. Security is critical; don't weaken existing protections.

## Network Boundaries

### Internal Services

Services communicate within a trusted network:

- **PolyCore ↔ EdgeRelay**: gRPC (internal)
- **EdgeRelay ↔ EdgePop**: UDP RTP/RTCP (internal)
- **PolyCore ↔ RoomDirectory**: gRPC (internal)
- **EdgeGate ↔ PolyCore**: RTP/RTCP (internal)
- **EdgeGate ↔ RoomDirectory**: gRPC (internal, for PolyCore allocation)
- **RoomDirectory ↔ Redis**: Redis protocol (internal, source of truth for leases/epochs)
- **PolyCore ↔ Redis**: Redis protocol (internal, for presence heartbeat)

### External Interfaces

Services exposed to external clients:

- **EdgeGate**: WebRTC (DTLS/SRTP encrypted)
- **EdgePop**: WebRTC (DTLS/SRTP encrypted)
- **StreamCaster**: RTMP (may be external)

### Network Policies

Kubernetes NetworkPolicies should restrict:

- Ingress: Only allow traffic from expected sources
- Egress: Only allow traffic to expected destinations
- Inter-pod: Only allow communication between related services

Example NetworkPolicy:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: coralie-sfu-policy
spec:
  podSelector:
    matchLabels:
      app: coralie-sfu
  policyTypes:
    - Ingress
    - Egress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: coralie-sfu
  egress:
    - to:
        - podSelector:
            matchLabels:
              app: coralie-sfu
```

## Authentication and Authorization

### Current State

- **RoomDirectory**: Epoch-based lease ownership (no explicit auth)
- **EdgeRelay**: Flow registration requires valid epoch
- **HTTP endpoints**: No authentication (internal network assumed)

### Planned Enhancements

1. **mTLS for gRPC**: Mutual TLS for service-to-service communication
2. **API Keys**: For external API access
3. **JWT Tokens**: For room access and ownership
4. **OAuth2**: For user authentication (future)

### Redis Trust Boundary

**Redis is the source of truth for room allocation and PolyCore presence.**

- **Network**: Redis must be on an internal network, not exposed to the internet
- **Authentication**: Redis password authentication is supported (via `ROOMDIRECTORY_REDIS_PASSWORD`, `POLYCORE_REDIS_PASSWORD`)
- **Access Control**: Only RoomDirectory and PolyCore services should access Redis
- **Future**: Redis AUTH and ACLs should be configured for production
- **Future**: mTLS between services and Redis (not implemented yet)

**Security Considerations**:
- Redis contains critical state (room ownership, epochs, presence)
- Compromise of Redis could lead to room hijacking or denial of service
- Ensure Redis is protected by network policies and authentication

## Encryption

### WebRTC (EdgeGate, EdgePop)

- **DTLS**: Encrypts signaling and data channels
- **SRTP**: Encrypts RTP media streams
- **ICE**: Secure candidate exchange

WebRTC provides end-to-end encryption for media.

### gRPC (Future: mTLS)

Planned: Mutual TLS for gRPC services:

- RoomDirectory ↔ PolyCore
- EdgeRelay ↔ PolyCore
- EdgeRelay ↔ RoomDirectory

### HTTP

Currently: Plain HTTP (internal network assumed)

Future: TLS for external-facing HTTP endpoints

## Epoch Security

### Epoch Validation

- Epochs prevent replay attacks
- EdgeRelay validates epoch with RoomDirectory
- Old epoch flows are invalidated on ownership change

### Lease Security

- Lease TTL prevents indefinite ownership
- Lease renewal required before expiration
- New owner acquires new epoch (invalidates old)

## Input Validation

### Protocol Validation

- Validate RTP/RTCP packet formats
- Validate gRPC message formats
- Validate SDP offers/answers
- Reject malformed packets

### Rate Limiting

- Limit WebRTC connection attempts
- Limit gRPC request rate
- Limit UDP packet rate (DDoS protection)

## Secrets Management

### Environment Variables

- Never commit secrets to version control
- Use `.env` for local development (gitignored)
- Use Kubernetes Secrets for production

### Kubernetes Secrets

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: coralie-sfu-secrets
type: Opaque
stringData:
  api-key: <secret>
  tls-cert: <cert>
  tls-key: <key>
```

Reference in Deployment:

```yaml
env:
  - name: API_KEY
    valueFrom:
      secretKeyRef:
        name: coralie-sfu-secrets
        key: api-key
```

## Security Best Practices

### Code Security

1. **Input Validation**: Validate all inputs
2. **Error Handling**: Don't leak sensitive information in errors
3. **Dependencies**: Keep dependencies updated
4. **No Hardcoded Secrets**: Use environment variables or secrets

### Operational Security

1. **Least Privilege**: Services run with minimal permissions
2. **Network Segmentation**: Isolate services appropriately
3. **Logging**: Log security events (but not secrets)
4. **Monitoring**: Alert on suspicious activity

### Deployment Security

1. **Image Scanning**: Scan Docker images for vulnerabilities
2. **Non-Root Containers**: Run containers as non-root user
3. **Read-Only Filesystems**: Use read-only root filesystem where possible
4. **Resource Limits**: Set CPU/memory limits

## Threat Model

### Potential Threats

1. **DDoS**: Overwhelm services with traffic
   - Mitigation: Rate limiting, network policies

2. **Replay Attacks**: Replay old packets/flows
   - Mitigation: Epoch validation, timestamps

3. **Man-in-the-Middle**: Intercept service communication
   - Mitigation: mTLS (planned), network policies

4. **Unauthorized Access**: Access rooms without permission
   - Mitigation: Authentication/authorization (planned)

5. **Resource Exhaustion**: Exhaust CPU/memory/network
   - Mitigation: Resource limits, rate limiting

## Compliance Considerations

### Data Privacy

- Media streams may contain personal data
- Ensure compliance with GDPR, CCPA, etc.
- Implement data retention policies

### Audit Logging

- Log security-relevant events:
  - Lease acquisitions/releases
  - Flow registrations
  - Authentication failures
  - Unusual patterns

## Future Security Enhancements

1. **mTLS**: Mutual TLS for all gRPC communication
2. **Authentication**: JWT-based authentication for room access
3. **Authorization**: Role-based access control (RBAC)
4. **Encryption at Rest**: If persistent storage is added
5. **Security Scanning**: Automated vulnerability scanning
6. **Penetration Testing**: Regular security audits

## Reporting Security Issues

Report security vulnerabilities through:
- Private security contact (TBD)
- Responsible disclosure process

Do not report security issues in public repositories.
