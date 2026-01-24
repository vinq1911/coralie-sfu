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
  onRemoteTrack?: (participantId: string, track: MediaStreamTrack) => void;
  onParticipantJoined?: (participantId: string, displayName: string) => void;
  onParticipantLeft?: (participantId: string) => void;
  onError?: (error: Error) => void;
  onRedirect?: (newWsUrl: string) => void;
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
      // Step 1: Get nonce
      const nonce = await this.tokenClient.getNonce();

      // Step 2: Sign challenge
      const signature = await this.identity.sign(roomId);
      const timestamp = Date.now();

      // Step 3: Get token
      const tokenResponse = await this.tokenClient.getToken({
        room_id: roomId,
        display_name: displayName,
        public_key: this.identity.getPublicKeyB64(),
        signature: signature,
        timestamp: timestamp,
      });

      // Step 4: Get media (audio/video)
      const mediaStream = await this.mediaClient.getMediaStream(mediaConstraints);

      // Step 5: Connect to WebSocket
      await this.rtcClient.connect(
        tokenResponse.ws_url,
        tokenResponse.iceServers,
        mediaStream,
        {
          onRemoteTrack: this.events.onRemoteTrack,
          onParticipantJoined: this.events.onParticipantJoined,
          onParticipantLeft: this.events.onParticipantLeft,
          onRedirect: async (newWsUrl: string) => {
            console.log(`Redirect to ${newWsUrl}`);
            await this.disconnect();
            // Reconnect with token and new URL (client app decides)
            this.events.onRedirect?.(newWsUrl);
          },
          onError: (err) => this.events.onError?.(err),
        }
      );

      this.connected = true;
      this.events.onConnected?.();
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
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
