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
  private localParticipantId: string | null = null;
  private mediaStream: MediaStream | null = null;
  private iceServers: ICEServer[] = [];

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
          
          // Store media stream and ICE servers for later use
          this.mediaStream = mediaStream;
          this.iceServers = iceServers;
          
          await this.handleMessage(msg);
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
  private async handleMessage(msg: any): Promise<void> {
    switch (msg.type) {
      case "join_response":
        // Store local participant ID
        if (msg.data?.participant_id) {
          this.localParticipantId = msg.data.participant_id;
          console.log(`[RTCClient] Local participant ID: ${this.localParticipantId.substring(0, 8)}...`);
        }
        
        // Join confirmed; create PeerConnection and send offer to each existing participant
        // Only create offer if we are the initiator (lexicographically smaller ID)
        if (msg.data?.existing_participants) {
          for (const participant of msg.data.existing_participants) {
            if (this.shouldCreateOffer(participant.participant_id)) {
              console.log(`[RTCClient] Creating offer for existing participant: ${participant.participant_id.substring(0, 8)}...`);
              await this.createOfferForParticipant(participant.participant_id);
            } else {
              console.log(`[RTCClient] Waiting for offer from existing participant: ${participant.participant_id.substring(0, 8)}...`);
            }
          }
        }
        break;

      case "participant-joined":
        this.events.onParticipantJoined?.(
          msg.data?.participant_id,
          msg.data?.display_name
        );
        // Only create offer if we are the initiator (lexicographically smaller ID)
        if (this.shouldCreateOffer(msg.data?.participant_id)) {
          console.log(`[RTCClient] Creating offer for new participant: ${msg.data?.participant_id.substring(0, 8)}...`);
          await this.createOfferForParticipant(msg.data?.participant_id);
        } else {
          console.log(`[RTCClient] Waiting for offer from new participant: ${msg.data?.participant_id.substring(0, 8)}...`);
        }
        break;

      case "participant-left":
        this.events.onParticipantLeft?.(msg.data?.participant_id);
        this.closePeerConnection(msg.data?.participant_id);
        break;

      case "offer":
        // Handle offer from peer - create answer
        console.log(`[RTCClient] Received offer from ${msg.data?.from?.substring(0, 8)}...`);
        await this.handleOffer(msg.data?.from, msg.data?.sdp);
        break;

      case "answer":
        // Handle answer from peer - set remote description
        console.log(`[RTCClient] Received answer from ${msg.data?.from?.substring(0, 8)}...`);
        await this.handleAnswer(msg.data?.from, msg.data?.sdp);
        break;

      case "ice":
        // Handle ICE candidate
        console.log(`[RTCClient] Received ICE candidate from ${msg.data?.from?.substring(0, 8)}...`);
        await this.handleICECandidate(msg.data?.from, msg.data?.candidate, msg.data?.sdp_mid, msg.data?.sdp_mline_index);
        break;

      case "redirect":
        this.events.onRedirect?.(msg.data?.ws_url);
        await this.disconnect();
        break;

      case "error":
        this.events.onError?.(new Error(msg.data?.message));
        break;

      default:
        console.log(`[RTCClient] Unknown message type: ${msg.type}`);
    }
  }

  /**
   * Determine if we should create an offer (initiator) or wait for an offer (responder).
   * Uses lexicographic comparison: participant with smaller ID is the initiator.
   */
  private shouldCreateOffer(participantId: string): boolean {
    if (!this.localParticipantId) {
      return false;
    }
    // If we already have a PeerConnection for this participant, don't create another offer
    if (this.peerConnections.has(participantId)) {
      return false;
    }
    // Participant with lexicographically smaller ID creates the offer
    return this.localParticipantId < participantId;
  }

  /**
   * Create a PeerConnection for a participant and send an offer.
   */
  private async createOfferForParticipant(participantId: string): Promise<void> {
    if (!this.mediaStream || !this.localParticipantId) {
      console.error("[RTCClient] Cannot create offer: missing media stream or participant ID");
      return;
    }

    // Don't create offer if PeerConnection already exists (we're the responder)
    if (this.peerConnections.has(participantId)) {
      console.log(`[RTCClient] PeerConnection already exists for ${participantId.substring(0, 8)}..., skipping offer creation`);
      return;
    }

    // Create PeerConnection
    const pc = new RTCPeerConnection({
      iceServers: this.iceServers.map(s => ({
        urls: s.urls,
        username: s.username,
        credential: s.credential,
      })),
    });

    // Add local tracks
    this.mediaStream.getTracks().forEach(track => {
      pc.addTrack(track, this.mediaStream!);
      console.log(`[RTCClient] Added local track: ${track.kind} (${track.id})`);
    });

    // Handle remote tracks
    pc.ontrack = (event) => {
      console.log(`[RTCClient] Received remote track from ${participantId.substring(0, 8)}...: ${event.track.kind}`);
      this.events.onRemoteTrack?.(participantId, event.track);
    };

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log(`[RTCClient] Sending ICE candidate to ${participantId.substring(0, 8)}...`);
        this.send({
          type: "ice",
          data: {
            from: this.localParticipantId,
            candidate: event.candidate.candidate,
            sdp_mid: event.candidate.sdpMid,
            sdp_mline_index: event.candidate.sdpMLineIndex,
          },
        });
      }
    };

    // Handle connection state changes
    pc.onconnectionstatechange = () => {
      console.log(`[RTCClient] Connection state with ${participantId.substring(0, 8)}...: ${pc.connectionState}`);
    };

    // Store PeerConnection
    this.peerConnections.set(participantId, pc);

    // Create and send offer
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      
      console.log(`[RTCClient] Sending offer to ${participantId.substring(0, 8)}...`);
      this.send({
        type: "offer",
        data: {
          from: this.localParticipantId,
          sdp: offer.sdp,
        },
      });
    } catch (err) {
      console.error(`[RTCClient] Failed to create offer:`, err);
      this.events.onError?.(new Error(`Failed to create offer: ${err}`));
    }
  }

  /**
   * Handle incoming offer - create answer.
   */
  private async handleOffer(fromParticipantId: string, sdp: string): Promise<void> {
    if (!this.mediaStream || !this.localParticipantId) {
      console.error("[RTCClient] Cannot handle offer: missing media stream or participant ID");
      return;
    }

    // Get or create PeerConnection
    let pc = this.peerConnections.get(fromParticipantId);
    
    // Safety check: if we already have a PeerConnection, we shouldn't be receiving an offer
    // (we should be receiving an answer instead). This can happen in race conditions.
    if (pc && pc.signalingState !== "stable") {
      console.warn(`[RTCClient] Received offer from ${fromParticipantId.substring(0, 8)}... but PeerConnection is in ${pc.signalingState} state. This shouldn't happen with deterministic offer rule.`);
      // Close the existing connection and create a new one
      pc.close();
      this.peerConnections.delete(fromParticipantId);
      pc = null;
    }
    
    if (!pc) {
      // Create new PeerConnection
      pc = new RTCPeerConnection({
        iceServers: this.iceServers.map(s => ({
          urls: s.urls,
          username: s.username,
          credential: s.credential,
        })),
      });

      // Add local tracks
      this.mediaStream.getTracks().forEach(track => {
        pc!.addTrack(track, this.mediaStream!);
      });

      // Handle remote tracks
      pc.ontrack = (event) => {
        console.log(`[RTCClient] Received remote track from ${fromParticipantId.substring(0, 8)}...: ${event.track.kind}`);
        this.events.onRemoteTrack?.(fromParticipantId, event.track);
      };

      // Handle ICE candidates
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          this.send({
            type: "ice",
            data: {
              from: this.localParticipantId,
              candidate: event.candidate.candidate,
              sdp_mid: event.candidate.sdpMid,
              sdp_mline_index: event.candidate.sdpMLineIndex,
            },
          });
        }
      };

      this.peerConnections.set(fromParticipantId, pc);
    }

    try {
      // Set remote description
      await pc.setRemoteDescription(new RTCSessionDescription({ type: "offer", sdp }));
      
      // Create and send answer
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      
      console.log(`[RTCClient] Sending answer to ${fromParticipantId.substring(0, 8)}...`);
      this.send({
        type: "answer",
        data: {
          from: this.localParticipantId,
          to: fromParticipantId,
          sdp: answer.sdp,
        },
      });
    } catch (err) {
      console.error(`[RTCClient] Failed to handle offer:`, err);
      this.events.onError?.(new Error(`Failed to handle offer: ${err}`));
    }
  }

  /**
   * Handle incoming answer - set remote description.
   */
  private async handleAnswer(fromParticipantId: string, sdp: string): Promise<void> {
    const pc = this.peerConnections.get(fromParticipantId);
    if (!pc) {
      console.error(`[RTCClient] No PeerConnection found for participant ${fromParticipantId.substring(0, 8)}...`);
      return;
    }

    try {
      await pc.setRemoteDescription(new RTCSessionDescription({ type: "answer", sdp }));
      console.log(`[RTCClient] Set remote description (answer) from ${fromParticipantId.substring(0, 8)}...`);
    } catch (err) {
      console.error(`[RTCClient] Failed to set remote description:`, err);
      this.events.onError?.(new Error(`Failed to set remote description: ${err}`));
    }
  }

  /**
   * Handle incoming ICE candidate.
   */
  private async handleICECandidate(
    fromParticipantId: string,
    candidate: string,
    sdpMid: string | null,
    sdpMLineIndex: number | null
  ): Promise<void> {
    const pc = this.peerConnections.get(fromParticipantId);
    if (!pc) {
      console.error(`[RTCClient] No PeerConnection found for participant ${fromParticipantId.substring(0, 8)}...`);
      return;
    }

    try {
      await pc.addIceCandidate(new RTCIceCandidate({
        candidate: candidate,
        sdpMid: sdpMid || undefined,
        sdpMLineIndex: sdpMLineIndex || undefined,
      }));
      console.log(`[RTCClient] Added ICE candidate from ${fromParticipantId.substring(0, 8)}...`);
    } catch (err) {
      console.error(`[RTCClient] Failed to add ICE candidate:`, err);
      // Don't treat this as a fatal error - ICE candidates can fail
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
