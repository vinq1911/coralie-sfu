# Security Review: [Feature Name]

## Review Info

| Field | Value |
|-------|-------|
| Reviewer | |
| Date | |
| Status | Pending / Approved / Needs Changes |

## Checklist

### Authentication

- [ ] Auth mechanism appropriate for the interface
- [ ] Credentials not logged or exposed
- [ ] Token expiry and rotation handled

### Input Validation

- [ ] All external input validated
- [ ] Proto validation rules applied
- [ ] Error messages don't leak internals

### Network

- [ ] No plaintext secrets over network
- [ ] WebRTC uses DTLS/SRTP (Pion default)
- [ ] gRPC uses TLS in production
- [ ] CORS configured correctly

### Code

- [ ] No hardcoded secrets
- [ ] Context timeouts on all external calls
- [ ] Goroutines clean up on context cancellation
- [ ] Dependencies reviewed for known vulnerabilities

### Deployment

- [ ] Distroless base image used
- [ ] Non-root user in container
- [ ] K8s NetworkPolicy restricts traffic
- [ ] Secrets managed via K8s secrets/env, not config

## Findings

| ID | Severity | Finding | Resolution |
|----|----------|---------|-----------|
| | | | |

## Decision

- [ ] Approved
- [ ] Approved with conditions
- [ ] Rejected (needs redesign)
