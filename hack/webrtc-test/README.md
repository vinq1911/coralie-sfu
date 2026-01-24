# EdgeGate WebRTC Test Client

Reusable WebRTC session client for testing EdgeGate interactive participants.

## Architecture

**Core (Production-Ready):**
- `src/core/client.ts` - Main `EdgeGateRTCSession` API
- `src/core/identity.ts` - Identity key generation and signing
- `src/core/token.ts` - Token client (nonce, auth)
- `src/core/rtc.ts` - WebRTC peer connection management
- `src/core/media.ts` - Media stream capture (audio/video)

**UI (Hack-Only, Disposable):**
- `index.html` - Minimal HTML interface
- Browser-based testing only

## Usage

```typescript
import { EdgeGateRTCSession } from "./src/core/client";
import { Identity } from "./src/core/identity";

// Generate identity
const identity = await Identity.generate();

// Create session
const session = new EdgeGateRTCSession(
  "http://localhost:8080",
  identity,
  {
    onConnected: () => console.log("Connected!"),
    onRemoteTrack: (participantId, track) => console.log("Got track from", participantId),
    onError: (err) => console.error(err),
  }
);

// Connect
await session.connect("my-room", "Alice");

// Mute/unmute
session.setAudioEnabled(false);
session.setVideoEnabled(true);

// Disconnect
await session.disconnect();
```

## Features

- ✅ Ed25519-based nonce challenge authentication
- ✅ Automatic token exchange
- ✅ WebSocket connection with redirect handling
- ✅ Media capture (audio/video)
- ✅ Audio/video mute controls
- ✅ Event subscriptions
- ⏳ SDP offer/answer handling (stub for COMMIT 5)
- ⏳ Peer connection management (stub)
- ⏳ Remote track rendering (minimal)

## Future Improvements

- **React wrapper**: Migrate UI logic to React component
- **SDP handling**: Integrate pion-webrtc or similar for offer/answer
- **Advanced controls**: Speaker selection, bitrate adaptation
- **Metrics**: Gather WebRTC stats (latency, bandwidth, packet loss)

## Browser Compatibility

Requires:
- WebRTC support (Chrome, Firefox, Safari, Edge)
- Web Crypto API for Ed25519 signing
- WebSocket support

## Development

Core is reusable; UI layer is intentionally minimal and can be replaced with any framework.
