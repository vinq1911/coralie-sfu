# EdgeGate Authentication

## Overview

EdgeGate uses **nonce-based signature challenges** with Ed25519 public-key cryptography and JWT tokens for client authentication.

## Terminology

Uses neutral terms exclusively:
- **IdentityKey**: Ed25519 signing keypair (public + private)
- **PublicKey**: Ed25519 public key (base64-encoded)
- **Signer**: Entity that creates signatures
- **NonceChallenge**: Time-limited random token for signature proof

## Authentication Flow

```
Client                          EdgeGate
  |                               |
  |------- GET /api/v1/auth/nonce --> [Issue nonce + TTL]
  | <------ Nonce (60s TTL) ------|
  |                               |
  | [Sign: nonce || room_id || ts]|
  |                               |
  |--- POST /api/v1/auth/token --> [Verify signature]
  |  (room_id, display_name,      [Create JWT token]
  |   public_key, signature, ts)   [Add ICE servers]
  |                               |
  | <-- JWT + iceServers + ws_url |
  |                               |
  |-------- WS /ws?token=JWT ----> [Verify JWT]
  |                               [Create room/participant]
```

## Endpoints

### GET /api/v1/auth/nonce

Returns a fresh nonce valid for 60 seconds.

```json
{
  "nonce": "hex_encoded_random_bytes",
  "expires_at": 1234567890123
}
```

### POST /api/v1/auth/token

Exchanges a signature for a JWT token.

**Request:**
```json
{
  "room_id": "my-room",
  "display_name": "Alice",
  "public_key": "base64_encoded_ed25519_public_key",
  "signature": "base64_encoded_signature_of_room_id",
  "timestamp": 1234567890000
}
```

**Response:**
```json
{
  "token": "edDSA.payload.signature",
  "iceServers": [
    {
      "urls": ["stun:stun.l.google.com:19302"]
    }
  ],
  "ws_url": "ws://localhost:8080/ws",
  "room_id": "my-room",
  "participant_id": "base64_encoded_public_key"
}
```

### GET /ws?token=<jwt>

WebSocket endpoint for real-time signaling. Requires valid JWT token in query.

## Signature Verification

Clients sign the **room_id** to prove they control the private key corresponding to their public key.

Example (Node.js with libsodium):
```javascript
const nacl = require('tweetnacl');
const utils = require('tweetnacl-util');

const publicKey = utils.decodeBase64("...");
const message = Buffer.from("my-room");
const signature = utils.decodeBase64("...");

const isValid = nacl.sign.detached.verify(message, signature, publicKey);
```

## JWT Structure

**Header:**
```json
{
  "alg": "EdDSA",
  "typ": "JWT"
}
```

**Payload:**
```json
{
  "iss": "edgegate",
  "sub": "client_public_key_base64",
  "room": "room_id",
  "name": "display_name",
  "iat": 1234567890,
  "exp": 1234571490,
  "sig_hash": "sha256_of_original_signature"
}
```

## Implementation Notes

- **Nonce TTL**: Configurable via `NONCE_EXPIRY_SECONDS` (default: 60s)
- **JWT TTL**: 1 hour (hardcoded for COMMIT 1, configurable in future)
- **Timestamp tolerance**: ±30 seconds for clock skew
- **Signature algorithm**: Ed25519 (ECDSA not supported)
- **Key format**: Base64 encoding for JSON compatibility

## Configuration

```bash
# EdgeGate instance identity (signing key)
export CORALIE_EDGEGATE_PASSPHRASE="base64_bip39_mnemonic"  # Optional; ephemeral if not set

# Nonce challenge TTL
export NONCE_EXPIRY_SECONDS=60

# Public WebSocket URL for token responses
export EDGEGATE_PUBLIC_WS_URL="ws://edgegate.example.com/ws"
```

## Future Extensions

- BIP-39 mnemonic-based deterministic key generation
- Credential rotation via ephemeral TURN token service
- Rate limiting on nonce/token endpoints
- Key revocation mechanism
