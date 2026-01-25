/**
 * WebRTC client for EdgeGate.
 * Purpose: Manage PeerConnection, handle WebSocket signaling.
 */

import { ICEServer } from "./token";

export interface RTCClientEvents {
  onRemoteTrack?: (participantId: string, track: MediaStreamTrack) => void;
  onParticipantJoined?: (participantId: string, displayName: string) => void;
  onParticipantLeft?: (participantId: string) => void;
  onRedirect?: (wsUrl: string) => void;
  onError?: (error: Error) => void;
}

export class RTCClient {
  private ws: WebSocket | null = null;
  private peerConnections: Map<string, RTCPeerConnection> = new Map();
  private events: RTCClientEvents;

  constructor() {
    this.events = {};
  }

  /**
   * Connect to EdgeGate WebSocket.
   */
  async connect(
    wsUrl: string,
    token: string,
    iceServers: ICEServer[],
    mediaStream: MediaStream,
    events: RTCClientEvents
  ): Promise<void> {
    this.events = events;

    return new Promise((resolve, reject) => {
      const url = new URL(wsUrl);
      // Add token to query parameter (required by EdgeGate)
      url.searchParams.set("token", token);
      const wsUrlWithToken = url.toString();
      console.log("[RTCClient] Connecting to WebSocket:", wsUrlWithToken.substring(0, 50) + "...");
      this.ws = new WebSocket(wsUrlWithToken);

      this.ws.onopen = () => {
        console.log("WebSocket connected");
        resolve();
      };

      this.ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);
          console.log("[RTCClient] Received message:", msg.type, msg.data);
          
          // Handle error messages immediately
          if (msg.type === "error") {
            const errorData = msg.data as { code?: number; message?: string };
            const errorMsg = errorData?.message || "Unknown error";
            console.error("[RTCClient] Server error:", errorMsg, "code:", errorData?.code);
            this.events.onError?.(new Error(`Server error: ${errorMsg}`));
            return;
          }
          
          await this.handleMessage(msg, iceServers, mediaStream);
        } catch (err) {
          console.error("[RTCClient] Message handling error:", err);
          this.events.onError?.(new Error(`Message error: ${err}`));
        }
      };

      this.ws.onerror = (event: Event) => {
        console.error("[RTCClient] WebSocket error event:", event);
        const error = new Error(`WebSocket connection failed: ${event.type}`);
        this.events.onError?.(error);
        reject(error);
      };

      this.ws.onclose = (event: CloseEvent) => {
        console.log("[RTCClient] WebSocket closed:", {
          code: event.code,
          reason: event.reason,
          wasClean: event.wasClean,
        });
      };
    });
  }

  /**
   * Handle incoming WebSocket message.
   */
  private async handleMessage(
    msg: any,
    iceServers: ICEServer[],
    mediaStream: MediaStream
  ): Promise<void> {
    switch (msg.type) {
      case "join_response":
        // Join confirmed; setup PeerConnection for each existing participant
        if (msg.data?.existing_participants) {
          for (const participant of msg.data.existing_participants) {
            // TODO: Create offer to each participant
            console.log(
              `Existing participant: ${participant.participant_id}`
            );
          }
        }
        break;

      case "participant-joined":
        this.events.onParticipantJoined?.(
          msg.data?.participant_id,
          msg.data?.display_name
        );
        // TODO: Create offer to new participant
        break;

      case "participant-left":
        this.events.onParticipantLeft?.(msg.data?.participant_id);
        this.closePeerConnection(msg.data?.participant_id);
        break;

      case "offer":
        // TODO: Handle offer from peer
        console.log(`Offer from ${msg.data?.from}`);
        break;

      case "answer":
        // TODO: Handle answer from peer
        console.log(`Answer from ${msg.data?.to}`);
        break;

      case "ice":
        // TODO: Handle ICE candidate
        console.log(`ICE from ${msg.data?.from}`);
        break;

      case "redirect":
        this.events.onRedirect?.(msg.data?.ws_url);
        await this.disconnect();
        break;

      case "error":
        this.events.onError?.(new Error(msg.data?.message));
        break;

      default:
        console.log(`Unknown message type: ${msg.type}`);
    }
  }

  /**
   * Send message over WebSocket.
   */
  send(msg: any): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  /**
   * Close a peer connection by participant ID.
   */
  private closePeerConnection(participantId: string): void {
    const pc = this.peerConnections.get(participantId);
    if (pc) {
      pc.close();
      this.peerConnections.delete(participantId);
    }
  }

  /**
   * Disconnect from WebSocket.
   */
  async disconnect(): Promise<void> {
    // Close all peer connections
    for (const [, pc] of this.peerConnections) {
      pc.close();
    }
    this.peerConnections.clear();

    // Close WebSocket
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
