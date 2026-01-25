/**
 * EdgeGate RTC Test Client - Core Logic
 * Purpose: Reusable WebRTC session management for EdgeGate testing.
 * Exports: EdgeGateRTCSession class for headless testing and UI integration.
 * If you are an AI agent: This core is production-ready; UI layer is hack-only and disposable.
 */

import { Identity } from "./identity";
import { TokenClient } from "./token";
import { RTCClient } from "./rtc";
import { MediaClient } from "./media";

export interface EdgeGateRTCSessionEvents {
  onConnected?: () => void;
  onDisconnected?: () => void;
  onRemoteTrack?: (participantId: string, track: MediaStreamTrack, receiver?: RTCRtpReceiver) => void;
  onParticipantJoined?: (participantId: string, displayName: string) => void;
  onParticipantLeft?: (participantId: string) => void;
  onError?: (error: Error) => void;
  onRedirect?: (newWsUrl: string) => void;
  onConnectionStateChange?: (connectionState: RTCPeerConnectionState, iceConnectionState: RTCIceConnectionState) => void;
}

/**
 * EdgeGateRTCSession: Main API for WebRTC connectivity to EdgeGate.
 * Handles authentication, token exchange, WebSocket connection, and media.
 */
export class EdgeGateRTCSession {
  private identity: Identity;
  private tokenClient: TokenClient;
  private rtcClient: RTCClient;
  private mediaClient: MediaClient;
  private events: EdgeGateRTCSessionEvents;
  private connected = false;

  constructor(
    edgeGateUrl: string, // e.g., http://localhost:8080
    identity: Identity,
    events?: EdgeGateRTCSessionEvents
  ) {
    this.identity = identity;
    this.events = events || {};
    this.tokenClient = new TokenClient(edgeGateUrl);
    this.rtcClient = new RTCClient();
    this.mediaClient = new MediaClient();
  }

  /**
   * Connect to EdgeGate for a room with audio/video.
   */
  async connect(
    roomId: string,
    displayName: string,
    mediaConstraints?: MediaStreamConstraints
  ): Promise<void> {
    try {
      console.log("[EdgeGateRTCSession] Starting connection to room:", roomId);
      
      // Step 1: Get nonce
      console.log("[EdgeGateRTCSession] Step 1: Requesting nonce...");
      const nonce = await this.tokenClient.getNonce();
      console.log("[EdgeGateRTCSession] Step 1: Got nonce:", nonce.substring(0, 16) + "...");

      // Step 2: Sign challenge
      console.log("[EdgeGateRTCSession] Step 2: Signing room ID...");
      const signature = await this.identity.sign(roomId);
      const timestamp = Date.now();
      console.log("[EdgeGateRTCSession] Step 2: Signature created, timestamp:", timestamp);

      // Step 3: Get token
      console.log("[EdgeGateRTCSession] Step 3: Requesting token...");
      const publicKeyB64 = this.identity.getPublicKeyB64();
      console.log("[EdgeGateRTCSession] Step 3: Public key (first 20 chars):", publicKeyB64.substring(0, 20) + "...");
      
      const tokenResponse = await this.tokenClient.getToken({
        room_id: roomId,
        display_name: displayName,
        public_key: publicKeyB64,
        signature: signature,
        timestamp: timestamp,
      });
      console.log("[EdgeGateRTCSession] Step 3: Token received, ws_url:", tokenResponse.ws_url);
      console.log("[EdgeGateRTCSession] Step 3: ICE servers:", tokenResponse.iceServers.length, "servers");

      // Step 4: Get media (audio/video)
      console.log("[EdgeGateRTCSession] Step 4: Requesting media stream...");
      const mediaStream = await this.mediaClient.getMediaStream(mediaConstraints);
      console.log("[EdgeGateRTCSession] Step 4: Media stream obtained, tracks:", mediaStream.getTracks().length);

      // Step 5: Connect to WebSocket
      console.log("[EdgeGateRTCSession] Step 5: Connecting to WebSocket:", tokenResponse.ws_url);
      await this.rtcClient.connect(
        tokenResponse.ws_url,
        tokenResponse.token,
        tokenResponse.iceServers,
        mediaStream,
        {
          onRemoteTrack: (participantId, track, receiver) => {
            this.events.onRemoteTrack?.(participantId, track, receiver);
          },
          onParticipantJoined: this.events.onParticipantJoined,
          onParticipantLeft: this.events.onParticipantLeft,
          onRedirect: async (newWsUrl: string) => {
            console.log("[EdgeGateRTCSession] Redirect to:", newWsUrl);
            await this.disconnect();
            // Reconnect with token and new URL (client app decides)
            this.events.onRedirect?.(newWsUrl);
          },
          onError: (err) => {
            console.error("[EdgeGateRTCSession] RTC error:", err);
            this.events.onError?.(err);
          },
          onConnectionStateChange: this.events.onConnectionStateChange,
        }
      );

      console.log("[EdgeGateRTCSession] Connection established successfully");
      this.connected = true;
      this.events.onConnected?.();
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      console.error("[EdgeGateRTCSession] Connection failed:", error);
      console.error("[EdgeGateRTCSession] Error stack:", error.stack);
      this.events.onError?.(error);
      throw error;
    }
  }

  /**
   * Disconnect from room.
   */
  async disconnect(): Promise<void> {
    try {
      await this.rtcClient.disconnect();
      await this.mediaClient.stop();
      this.connected = false;
      this.events.onDisconnected?.();
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      this.events.onError?.(error);
    }
  }

  /**
   * Toggle audio (mute/unmute).
   */
  setAudioEnabled(enabled: boolean): void {
    this.mediaClient.setAudioEnabled(enabled);
  }

  /**
   * Toggle video (stop/start).
   */
  setVideoEnabled(enabled: boolean): void {
    this.mediaClient.setVideoEnabled(enabled);
  }

  /**
   * Get current connection status.
   */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Get local media stream (for rendering in UI).
   */
  getLocalStream(): MediaStream | null {
    return this.mediaClient.getLocalStream();
  }
}
