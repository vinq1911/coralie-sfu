# Threat Analysis: [Feature Name]

## Scope

What components/interfaces are analyzed.

## Assets

| Asset | Sensitivity | Location |
|-------|------------|----------|
| | | |

## Threats

| ID | Threat | Category | Likelihood | Impact | Mitigation |
|----|--------|----------|------------|--------|-----------|
| T1 | | STRIDE | L/M/H | L/M/H | |
| T2 | | STRIDE | L/M/H | L/M/H | |

STRIDE categories: Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, Elevation of Privilege

## Network Boundaries

- Internal: gRPC between services
- External: WebRTC (DTLS/SRTP), RTMP, HTTP/WS

## Authentication / Authorization

- How is the caller authenticated?
- What authorization checks are performed?

## Data Protection

- Encryption in transit
- Encryption at rest
- Sensitive data handling

## Residual Risks

| Risk | Accepted Because |
|------|-----------------|
| | |
