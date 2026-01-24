// COMMIT 4: RoomManager and WebSocket Signaling
// Path: submodules/edgegate/internal/room/manager.go + signaling integration
//
// Purpose: Manage rooms and participants, handle WebSocket signaling
//
// Key components:
// - RoomManager: map of roomID -> Room, thread-safe
// - Room: map of participantID -> Participant, participants scoped to room
// - Participant: PeerConnection state, tracks inbound/outbound tracks
//
// Signaling flow:
// 1. Client connects to /ws with JWT (COMMIT 3 plumbing done)
// 2. WebSocket handler creates/joins participant in room
// 3. Participant sends "join" message listing existing participants
// 4. Participant sends/receives "offer", "answer", "ice" messages
// 5. On disconnect: remove participant, clean up
//
// TODO after COMMIT 4:
// - Actually handle offer/answer/ice messages
// - Track tracks for each participant
// - Implement N-1 routing (COMMIT 5)

// COMMIT 5: Interactive SFU Behavior (N-1 Routing)
// Path: submodules/edgegate/internal/sfu/ + RTP forwarding
//
// Purpose: Forward participant tracks, N-1 routing (no self-send)
//
// Key behavior:
// - When participant publishes track: create sender to each OTHER participant
// - When participant leaves: stop senders, remove from room
// - Use RTP/RTCP from Pion for packet handling (future)
// - Allocate buffers carefully (COMMIT 5 focus: structured logging)
//
// TODO: Actual media forwarding, RTP parsing, stats

// COMMIT 6: Hack WebRTC Test Client
// Path: hack/webrtc-test/src/core/
//
// Purpose: Reusable core + thin DOM layer
//
// Structure:
// - src/core/client.ts (EdgeGateRTCSession): Main API
// - src/core/rtc.ts: PeerConnection lifecycle, SDP handling
// - src/core/media.ts: getUserMedia, track management
// - src/core/token.ts: Fetch nonce, sign challenge, get token
// - src/ui-dom.ts: Minimal DOM/buttons (hack-only, disposable)
// - src/main.ts: Entry point
//
// Features:
// - Auto-redirect handling
// - Mute/unmute
// - Remote participant rendering
// - Event subscriptions for core logic
//
// Design: Core is prod-ready, UI is hack. React wrapper to come later.

// COMMIT 7: coralie-sfu-cli
// Path: cmd/coralie-sfu-cli/main.go
//
// Purpose: CLI tool for testing, automation
//
// Commands:
// - keygen: Generate Ed25519 keypair
// - sign: Sign a message with private key
// - auth nonce: GET /api/v1/auth/nonce
// - auth token: POST /api/v1/auth/token (needs endpoint, nonce, room, name)
//
// Implementation:
// - Share auth/identity/token packages with EdgeGate
// - Reuse JWT/signature logic
// - Output as JSON for scripting

// COMMIT 8: Documentation
// - docs/authentication.md: Nonce challenge, JWT, signature verification
// - docs/ice-and-turn.md: ICE providers, coturn setup guide
// - docs/architecture.md: Update for interactive path, room pinning
// - docs/local-dev.md: EdgeGate + hack client quickstart
//
// Focus: Match actual implementation, no aspirational claims
