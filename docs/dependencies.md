# Dependencies

**Purpose**: Documents external dependencies, their purpose, and integration plans.

**Scope**: Covers Go modules (Pion), planned CGO dependencies (libsoxr), and rationale for choices.

**If you are an AI agent**: When adding new dependencies, document them here and justify why stdlib or existing modules are insufficient.

## Go Modules

### Pion Stack

The Coralie SFU uses Pion packages extensively for WebRTC and RTP/RTCP functionality:

#### RTP/RTCP
- `github.com/pion/rtp`: RTP packet parsing and construction
- `github.com/pion/rtcp`: RTCP packet parsing and construction

**Why Pion**: Pion provides robust, well-tested RTP/RTCP implementations. Implementing RTP/RTCP from scratch would be error-prone and time-consuming.

#### SDP
- `github.com/pion/sdp/v3`: Session Description Protocol parsing and generation

**Why Pion**: SDP parsing is complex. Pion's SDP library handles WebRTC SDP offers/answers correctly.

#### ICE/STUN/TURN
- `github.com/pion/ice/v2`: Interactive Connectivity Establishment
- `github.com/pion/stun`: STUN protocol implementation
- `github.com/pion/turn/v2`: TURN protocol implementation

**Why Pion**: ICE/STUN/TURN are essential for WebRTC NAT traversal. Pion provides complete implementations.

#### SRTP/DTLS
- `github.com/pion/srtp/v2`: Secure RTP encryption/decryption
- `github.com/pion/dtls/v2`: DTLS protocol for WebRTC

**Why Pion**: SRTP and DTLS are required for WebRPC security. Pion provides Go-native implementations.

### SIP Note

**Important**: Pion is **not** a SIP stack. Do NOT claim SIP support via Pion.

For SIP integration, reference `../coralie-sip-worker` for SIP implementation patterns.

## Planned Dependencies

### libsoxr (CGO)

**Purpose**: High-quality audio resampling library.

**Status**: Planned for future integration, not required for v1.

**Integration Plan**:
1. Define accumulator resampler interface (pure Go)
2. Implement stub/pure Go fallback
3. Add CGO wrapper for libsoxr (optional, high-quality path)
4. Document CGO build requirements

**Why libsoxr**: Provides high-quality resampling with low latency, suitable for real-time audio processing.

**Why Not Required for v1**: Initial version can use stub/pure Go implementation. libsoxr integration can be added later without breaking changes.

### Resampler Interface

Services that need resampling should use the accumulator resampler interface:

```go
type Resampler interface {
    Resample(input []float32, output []float32) error
    Reset()
}
```

Implementation:
- Stub: No-op or passthrough (v1)
- Pure Go: Basic resampling (future)
- libsoxr: High-quality resampling via CGO (future)

## Standard Library Preference

The project prefers standard library when possible:

- **net/http**: HTTP servers and clients
- **context**: Context propagation and cancellation
- **log**: Basic logging (TODO: consider coralie-logging-go)
- **encoding/json**: JSON encoding/decoding
- **os**: Environment variables, file operations

## Dependency Management

### go.mod

Each service maintains its own `go.mod`:

- Go 1.25+ required
- Minimal dependencies
- Pin versions for reproducibility

### Version Pinning

Pin dependency versions in `go.mod`:

```go
require (
    github.com/pion/rtp v1.8.3
    github.com/pion/rtcp v1.2.12
)
```

### Updating Dependencies

Update dependencies carefully:

1. Review changelogs for breaking changes
2. Test thoroughly after updates
3. Update this document if adding new dependencies

## Avoiding Dependencies

### When Not to Add Dependencies

- **Custom env parsing**: Use `os.Getenv` and simple parsing
- **Custom logging**: Use stdlib `log` (or existing wrapper)
- **Custom RTP parsing**: Use Pion RTP/RTCP types
- **Reinventing wheels**: Prefer proven libraries (Pion) over custom implementations

### Justification Required

If adding a new dependency:
1. Document why stdlib is insufficient
2. Document why existing modules (Pion) don't cover the use case
3. Add to this document

## Build Requirements

### Go 1.25+

All services require Go 1.25 or later.

### CGO (Future)

libsoxr integration will require CGO:
- `CGO_ENABLED=1`
- libsoxr development headers
- C compiler (gcc/clang)

CGO builds are optional; pure Go builds should work without CGO.

## License Considerations

- **Pion**: MIT License (permissive)
- **libsoxr**: LGPL-2.1 (requires attention for commercial use)

Ensure license compatibility with project license.

## Security

### Dependency Vulnerabilities

- Regularly update dependencies
- Monitor security advisories
- Use tools like `go list -json -m all | nancy sleuth` for vulnerability scanning

### Supply Chain Security

- Pin dependency versions
- Use checksums (Go modules provide this)
- Review dependency changes in PRs
