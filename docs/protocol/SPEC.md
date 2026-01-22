# Coralie SFU Protocol Specification

**Purpose**: Defines the core protocol concepts, message formats, and flow semantics for the Coralie SFU system.

**Scope**: Covers ProgramKey/epoch/rungs, UDP backbone architecture, keyframe flow, and H.264 program decision logic.

**If you are an AI agent**: This spec must be kept in sync with `proto/coralie_sfu.proto` and service implementations. When protocol changes are made, update this document, the proto file, and all affected service code.

## ProgramKey and Epoch Semantics

### ProgramKey

A `ProgramKey` uniquely identifies a program stream within a room:

- `room_id`: Unique room identifier
- `epoch`: Epoch identifier for lease management (changes on ownership transfer)
- `rung`: Rendition ladder rung (r0 = highest quality, r1, r2, ... = lower quality)

### Epoch Management

Epochs are managed by the RoomDirectory service:

- Each room has a current epoch that identifies the active owner
- Epochs change when room ownership is transferred
- Program streams are tied to epochs; old epoch streams are invalidated
- EdgeRelay uses epochs to ensure it only forwards streams from the current epoch

## Rendition Ladder (Rungs)

The system supports multiple rendition rungs for adaptive streaming:

- **r0**: Highest quality (e.g., 1080p, high bitrate)
- **r1**: Medium quality (e.g., 720p, medium bitrate)
- **r2**: Lower quality (e.g., 480p, low bitrate)
- Additional rungs can be added as needed

Each rung is described by `RenditionMeta`:
- Resolution (width × height)
- Target bitrate
- Codec (e.g., H.264)
- Framerate

## UDP Backbone Architecture

The EdgeRelay service implements a UDP-based replication backbone:

### Flow Registration

1. PolyCore (or program source) registers a program flow with EdgeRelay via gRPC
2. Registration includes:
   - ProgramKey (room_id, epoch, rung)
   - RtpMapping (SSRC, payload type, codec)
   - Source UDP flow (IP:port for RTP/RTCP)
   - Target UDP flows (replication endpoints)

### Replication

EdgeRelay replicates RTP/RTCP packets from source to all registered targets:

- Receives RTP/RTCP packets on source UDP endpoint
- Forwards packets to all registered target endpoints
- Maintains flow state per ProgramKey
- Validates epoch matches current room epoch (invalidates stale flows)

### UDP Port Ranges

- RTP: Typically even-numbered ports (e.g., 50000, 50002, ...)
- RTCP: Typically odd-numbered ports (e.g., 50001, 50003, ...)
- Ports are allocated dynamically or configured per deployment

## Keyframe Flow

### Keyframe Requirements

- H.264 keyframes (IDR frames) are required for:
  - New viewer joins (EdgePop)
  - Rendition switches (adaptive bitrate)
  - Recovery from packet loss

### Keyframe Request Flow

1. EdgePop detects need for keyframe (new viewer, quality switch)
2. EdgePop requests keyframe via EdgeRelay or directly from PolyCore
3. PolyCore generates keyframe and injects into program stream
4. Keyframe propagates through EdgeRelay to all viewers

### Keyframe Injection

- PolyCore maintains keyframe generation capability
- Keyframes are injected into the program stream at the source
- All rungs receive keyframes (for consistency)

## H.264 Program Decision

### Codec Selection

- Primary codec: H.264 (AVC)
- Future: H.265 (HEVC) support planned

### Program Stream Characteristics

- Resolution: Determined by active rung
- Bitrate: Adaptive based on network conditions and viewer capabilities
- Framerate: Typically 30fps, configurable per rung

### Adaptive Bitrate Logic

1. PolyCore monitors network conditions and viewer feedback
2. Selects appropriate rung based on:
   - Available bandwidth
   - Viewer device capabilities
   - Network latency
3. Switches rungs dynamically (with keyframe injection)

## Message Flow Examples

### Room Creation and Program Start

1. Client requests room creation via RoomDirectory
2. RoomDirectory assigns epoch and returns lease
3. PolyCore registers program flow with EdgeRelay (epoch, r0)
4. EdgeRelay begins replicating RTP packets
5. Viewers connect via EdgePop, which pulls from EdgeRelay

### Viewer Join

1. Viewer connects to EdgePop via WebRTC
2. EdgePop requests program flow from EdgeRelay
3. EdgeRelay returns flow information (UDP endpoint, RTP mapping)
4. EdgePop requests keyframe from PolyCore
5. Keyframe arrives, viewer begins receiving stream

### Epoch Transition (Owner Change)

1. New owner acquires lease via RoomDirectory
2. RoomDirectory assigns new epoch
3. Old program flows (old epoch) are invalidated
4. New owner (PolyCore) registers new program flow (new epoch)
5. EdgeRelay begins replicating new epoch stream
6. Viewers transition to new epoch stream (with keyframe)

## Security Considerations

- Epoch validation prevents replay attacks
- UDP flows should be authenticated (future: mTLS)
- RoomDirectory enforces lease ownership
- Network boundaries: See `docs/security.md`

## Future Enhancements

- WebRTC data channels for control signaling
- SRT support for reliable transport
- Multi-codec support (VP8, VP9, AV1)
- Enhanced adaptive bitrate algorithms
