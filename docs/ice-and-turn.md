# ICE and TURN Configuration

## Overview

EdgeGate is **TURN-ready**: it provides proper ICE server configuration to clients but does NOT implement a TURN server. Use an external TURN service like **coturn**.

## ICE Providers

EdgeGate supports three configurable ICE server providers:

### 1. Disabled (Default)

STUN only, no TURN.

```bash
export ICE_TURN_MODE=disabled
export ICE_STUN_URLS="stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302"
```

### 2. Static TURN

Fixed TURN credentials shared across all clients.

```bash
export ICE_TURN_MODE=static
export ICE_STUN_URLS="stun:stun.l.google.com:19302"
export ICE_TURN_URLS="turn:turn.example.com:3478,turn:turn.example.com:5349?transport=tcp"
export ICE_TURN_USERNAME="user"
export ICE_TURN_PASSWORD="password"
```

**Warning**: Static credentials are a security risk in production. All clients use the same credentials.

### 3. Ephemeral TURN (Stub)

Ephemeral credentials generated per-client (future integration with TURN token service).

```bash
export ICE_TURN_MODE=ephemeral
export ICE_TURN_URLS="turn:turn.example.com:3478"
# Token service integration: TODO
```

## Token Response

The `/api/v1/auth/token` endpoint includes `iceServers` directly usable by RTCPeerConnection:

```json
{
  "iceServers": [
    {
      "urls": ["stun:stun.l.google.com:19302"],
    },
    {
      "urls": ["turn:turn.example.com:3478"],
      "username": "user",
      "credential": "password",
      "credentialType": "password"
    }
  ]
}
```

Client usage:
```javascript
const pc = new RTCPeerConnection({
  iceServers: tokenResponse.iceServers
});
```

## Coturn Setup (Recommended)

For production TURN service:

```bash
# Install coturn
apt-get install coturn

# Configure /etc/coturn/turnserver.conf
external-ip=YOUR_PUBLIC_IP
realm=example.com
username=user
password=password
listening-ip=0.0.0.0
listening-port=3478
tls-listening-port=5349

# Start
systemctl start coturn
```

Then configure EdgeGate:
```bash
export ICE_TURN_MODE=static
export ICE_TURN_URLS="turn:YOUR_PUBLIC_IP:3478,turn:YOUR_PUBLIC_IP:5349?transport=tcp"
export ICE_TURN_USERNAME=user
export ICE_TURN_PASSWORD=password
```

## ICE Force Relay

Parsed but not enforced:
```bash
export ICE_FORCE_RELAY=1  # Future: only use relay, no direct connections
```

## Bandwidth Estimation

ICE selection prefers:
1. Direct peer connection (lowest latency)
2. STUN (if direct unavailable)
3. TURN relay (if others unavailable)

TURN relayed traffic uses more bandwidth. Monitor for cost implications.

## Debugging

```bash
# Enable verbose logging
export LOG_LEVEL=debug
```

Look for ICE candidate gathering logs:
```
[ice] New candidate: candidate:...
[ice] Selected pair: ...
```

## Future Work

- **Ephemeral credentials**: Integrate with TURN token service (coturn REST API)
- **Credential rotation**: Automatic refresh before expiry
- **Quota enforcement**: Per-user bandwidth limits
- **Metrics**: ICE connection quality stats
