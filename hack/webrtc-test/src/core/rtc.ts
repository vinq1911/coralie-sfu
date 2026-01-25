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
  onConnectionStateChange?: (connectionState: RTCPeerConnectionState, iceConnectionState: RTCIceConnectionState) => void;
}

export class RTCClient {
  private ws: WebSocket | null = null;
  private peerConnections: Map<string, RTCPeerConnection> = new Map();
  private events: RTCClientEvents;
  private localParticipantId: string | null = null;
  private mediaStream: MediaStream | null = null;
  private iceServers: ICEServer[] = [];
  private pendingICECandidates: Array<{candidate: string, sdpMid: string | null, sdpMLineIndex: number | null}> = []; // Buffer for ICE candidates received before PC is created
  // Track which participant each track belongs to
  // Strategy: When a participant joins, the next renegotiation offer and tracks are from that participant
  private mostRecentJoinedParticipant: string | null = null; // Most recently joined participant ID
  private tracksFromRecentParticipant: Set<string> = new Set(); // Track IDs from the most recent participant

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
          if (this.localParticipantId) {
            console.log(`[RTCClient] Local participant ID: ${this.localParticipantId.substring(0, 8)}...`);
          }
        }
        
        // Join confirmed; wait for offer from EdgeGate (SFU model: EdgeGate creates offers)
        console.log(`[RTCClient] Waiting for offer from EdgeGate...`);
        if (msg.data?.existing_participants) {
          console.log(`[RTCClient] Room has ${msg.data.existing_participants.length} existing participant(s)`);
        }
        break;

      case "participant-joined":
        const joinedParticipantId = msg.data?.participant_id;
        this.events.onParticipantJoined?.(
          joinedParticipantId,
          msg.data?.display_name
        );
        // In SFU model, EdgeGate will handle forwarding tracks from new participants
        console.log(`[RTCClient] New participant joined: ${joinedParticipantId?.substring(0, 8)}... (EdgeGate will forward their tracks)`);
        
        // Track this as the most recently joined participant
        // Tracks that arrive after the next renegotiation offer will be from this participant
        if (joinedParticipantId) {
          this.mostRecentJoinedParticipant = joinedParticipantId;
          this.tracksFromRecentParticipant.clear(); // Clear previous tracking
        }
        break;

      case "participant-left":
        this.events.onParticipantLeft?.(msg.data?.participant_id);
        this.closePeerConnection(msg.data?.participant_id);
        break;

      case "offer":
        // Handle offer from EdgeGate (SFU model: EdgeGate is always the offerer)
        const offerFrom = msg.data?.from || "edgegate";
        console.log(`[RTCClient] Received offer from ${offerFrom}`);
        
        // If this is a renegotiation offer and we have a most recent participant,
        // tracks that arrive after this offer are from that participant
        const offerPcKey = "edgegate";
        const existingPC = this.peerConnections.get(offerPcKey);
        if (existingPC && this.mostRecentJoinedParticipant) {
          // This is a renegotiation offer - next tracks will be from mostRecentJoinedParticipant
          console.log(`[RTCClient] Renegotiation offer - next tracks will be from ${this.mostRecentJoinedParticipant.substring(0, 8)}...`);
        }
        
        await this.handleOfferFromEdgeGate(offerFrom, msg.data?.sdp);
        break;

      case "answer":
        // In SFU model, we don't receive answers from other participants
        // (we only send answers to EdgeGate)
        console.log(`[RTCClient] WARNING: Received answer message, but in SFU model we only send answers to EdgeGate`);
        break;

      case "ice":
      case "ice_candidate":
        // Handle ICE candidate from EdgeGate (support both "ice" and "ice_candidate" for compatibility)
        console.log(`[RTCClient] Received ICE candidate from EdgeGate`);
        const icePcKey = "edgegate";
        const pc = this.peerConnections.get(icePcKey);
        
        if (!pc) {
          // PeerConnection doesn't exist yet, buffer the candidate
          console.log(`[RTCClient] Buffering ICE candidate (PC not created yet)`);
          this.pendingICECandidates.push({
            candidate: msg.data?.candidate,
            sdpMid: msg.data?.sdp_mid || null,
            sdpMLineIndex: msg.data?.sdp_mline_index || null,
          });
        } else {
          // PC exists, handle immediately
          await this.handleICECandidate(icePcKey, msg.data?.candidate, msg.data?.sdp_mid, msg.data?.sdp_mline_index);
        }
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
   * Handle incoming offer from EdgeGate - create answer with our tracks.
   * In SFU model, EdgeGate creates offers to request our tracks.
   * Supports renegotiation: EdgeGate may send multiple offers over time.
   */
  private async handleOfferFromEdgeGate(_edgeGateId: string, sdp: string): Promise<void> {
    if (!this.mediaStream || !this.localParticipantId) {
      console.error("[RTCClient] Cannot handle offer: missing media stream or participant ID");
      return;
    }

    // Get or create PeerConnection for EdgeGate
    const pcKey = "edgegate"; // Use consistent key for EdgeGate connection
    let pc = this.peerConnections.get(pcKey);
    
    if (!pc) {
      // Create new PeerConnection for EdgeGate
      pc = new RTCPeerConnection({
        iceServers: this.iceServers.map(s => ({
          urls: s.urls,
          username: s.username,
          credential: s.credential,
        })),
      });

      // Add local tracks (these will be sent to EdgeGate)
      this.mediaStream.getTracks().forEach(track => {
        pc!.addTrack(track, this.mediaStream!);
        console.log(`[RTCClient] Added local track to EdgeGate: ${track.kind} (${track.id})`);
      });

      // Handle remote tracks from EdgeGate (tracks from other participants)
      pc.ontrack = (event) => {
        // In SFU model, EdgeGate forwards tracks from other participants
        // We need to identify which participant the track is from
        // Strategy: When a participant joins, the next renegotiation offer brings their tracks
        // We track the most recent participant and associate new tracks with them
        let participantId: string;
        
        if (this.tracksFromRecentParticipant.has(event.track.id)) {
          // We've seen this track before - it's from the most recent participant
          participantId = this.mostRecentJoinedParticipant || "unknown";
          console.log(`[RTCClient] Received remote track from EdgeGate: ${event.track.kind} (from ${participantId.substring(0, 8)}... - known track)`);
        } else if (this.mostRecentJoinedParticipant) {
          // New track and we have a most recent participant - assume it's from them
          participantId = this.mostRecentJoinedParticipant;
          this.tracksFromRecentParticipant.add(event.track.id);
          console.log(`[RTCClient] Received remote track from EdgeGate: ${event.track.kind} (from ${participantId.substring(0, 8)}... - new track, streamId: ${event.track.id})`);
        } else {
          // No recent participant - use generic ID (shouldn't happen in normal flow)
          // This can happen if tracks arrive before participant-joined event
          participantId = "remote";
          console.warn(`[RTCClient] Received remote track from EdgeGate: ${event.track.kind} (participant unknown - no recent participant)`);
        }
        
        // Log track details for debugging
        console.log(`[RTCClient] Track details: id=${event.track.id}, kind=${event.track.kind}, enabled=${event.track.enabled}, readyState=${event.track.readyState}, muted=${event.track.muted}`);
        
        this.events.onRemoteTrack?.(participantId, event.track);
      };

      // Handle ICE candidates
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          this.send({
            type: "ice_candidate",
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
        const currentPC = this.peerConnections.get(pcKey);
        if (currentPC) {
          console.log(`[RTCClient] Connection state with EdgeGate: ${currentPC.connectionState}`);
          this.events.onConnectionStateChange?.(currentPC.connectionState, currentPC.iceConnectionState);
        }
      };

      // Handle ICE connection state changes
      pc.oniceconnectionstatechange = () => {
        const currentPC = this.peerConnections.get(pcKey);
        if (currentPC) {
          console.log(`[RTCClient] ICE connection state with EdgeGate: ${currentPC.iceConnectionState}`);
          this.events.onConnectionStateChange?.(currentPC.connectionState, currentPC.iceConnectionState);
        }
      };

      this.peerConnections.set(pcKey, pc);
      
      // Process any pending ICE candidates that arrived before the PC was created
      for (const pendingCandidate of this.pendingICECandidates) {
        await this.handleICECandidate(pcKey, pendingCandidate.candidate, pendingCandidate.sdpMid, pendingCandidate.sdpMLineIndex);
      }
      this.pendingICECandidates = []; // Clear buffer
    } else {
      // PeerConnection already exists - this is a renegotiation offer
      console.log(`[RTCClient] Handling renegotiation offer (PC already exists, signaling state: ${pc.signalingState})`);
    }

    try {
      // Offer sanity check: verify offer has required m-lines and ICE credentials
      const hasAudio = sdp.includes("m=audio");
      const hasVideo = sdp.includes("m=video");
      const hasIceUfrag = sdp.includes("a=ice-ufrag");
      const hasIcePwd = sdp.includes("a=ice-pwd");
      
      console.log(`[RTCClient] Offer sanity check:`, {
        hasAudio,
        hasVideo,
        hasIceUfrag,
        hasIcePwd,
      });
      
      if (!hasAudio && !hasVideo) {
        console.error(`[RTCClient] ERROR: Offer missing both m=audio and m=video!`);
        console.error(`[RTCClient] Offer SDP (first 60 lines):`);
        const lines = sdp.split("\n").slice(0, 60);
        console.error(lines.join("\n"));
        throw new Error("Offer SDP missing m-lines");
      }
      
      if (!hasIceUfrag || !hasIcePwd) {
        console.warn(`[RTCClient] WARNING: Offer missing ICE credentials (ufrag: ${hasIceUfrag}, pwd: ${hasIcePwd})`);
      }
      
      // Step 1: Set remote description (EdgeGate's offer)
      // According to WebRTC spec, this must be done before creating answer
      // Note: This may be a renegotiation offer, so we handle it the same way
      await pc.setRemoteDescription(new RTCSessionDescription({ type: "offer", sdp }));
      console.log(`[RTCClient] Set remote description (offer) - may be renegotiation`);
      
      // Step 2: Create answer
      // The browser will generate an answer SDP, but it won't have ICE credentials yet
      const answer = await pc.createAnswer();
      
      // Step 3: Set local description
      // According to WebRTC spec, calling setLocalDescription() should:
      // - Add ICE credentials (ice-ufrag/ice-pwd) to the SDP synchronously
      // - Start ICE gathering automatically
      // - Update the localDescription property with the updated SDP
      await pc.setLocalDescription(answer);
      
      // Step 4: Verify credentials are present immediately after setLocalDescription
      // According to WebRTC spec, credentials should be added synchronously
      const localDesc = pc.localDescription;
      if (!localDesc) {
        throw new Error("Local description not set after setLocalDescription()");
      }
      
      // Check if SDP has ICE credentials (required by WebRTC spec)
      if (!localDesc.sdp.includes("ice-ufrag") || !localDesc.sdp.includes("ice-pwd")) {
        // This should never happen according to spec, but let's check the answer SDP too
        console.error(`[RTCClient] ERROR: Answer SDP missing ICE credentials after setLocalDescription()`);
        if (answer.sdp) {
          console.error(`[RTCClient] Answer SDP from createAnswer():`, answer.sdp.substring(0, 200));
        }
        console.error(`[RTCClient] Local description SDP:`, localDesc.sdp.substring(0, 200));
        console.error(`[RTCClient] ICE gathering state: ${pc.iceGatheringState}`);
        console.error(`[RTCClient] Signaling state: ${pc.signalingState}`);
        throw new Error(`Answer SDP missing ICE credentials after setLocalDescription(). This violates WebRTC spec.`);
      }
      
      console.log(`[RTCClient] Answer SDP has ICE credentials ✓ (gathering state: ${pc.iceGatheringState})`);
      
      // Step 5: Wait for ICE gathering to complete (optional, for including candidates in SDP)
      // In practice, we use trickle ICE, so we don't need to wait, but it's good practice
      // to wait a bit for initial candidates to be gathered
      if (pc.iceGatheringState !== "complete") {
        await new Promise<void>((resolve) => {
          // Check if gathering is already complete
          if (pc.iceGatheringState === "complete") {
            resolve();
            return;
          }
          
          // Wait for gathering to complete
          const onGatheringStateChange = () => {
            if (pc.iceGatheringState === "complete") {
              pc.removeEventListener("icegatheringstatechange", onGatheringStateChange);
              resolve();
            }
          };
          
          pc.addEventListener("icegatheringstatechange", onGatheringStateChange);
          
          // Timeout after 5 seconds - we don't need to wait forever since we use trickle ICE
          setTimeout(() => {
            pc.removeEventListener("icegatheringstatechange", onGatheringStateChange);
            console.log(`[RTCClient] ICE gathering not complete (state: ${pc.iceGatheringState}), proceeding with trickle ICE`);
            resolve();
          }, 5000);
        });
      }
      
      // Step 6: Get the final SDP (may have more candidates now)
      const finalAnswer = pc.localDescription;
      if (!finalAnswer) {
        throw new Error("Local description lost");
      }
      
      // Verify credentials are still present
      if (!finalAnswer.sdp.includes("ice-ufrag") || !finalAnswer.sdp.includes("ice-pwd")) {
        throw new Error(`Answer SDP lost ICE credentials during gathering. This should not happen.`);
      }
      
      console.log(`[RTCClient] Sending answer to EdgeGate (gathering: ${pc.iceGatheringState})`);
      
      // Step 7: Send answer to EdgeGate
      this.send({
        type: "answer",
        data: {
          from: this.localParticipantId,
          to: "edgegate",
          sdp: finalAnswer.sdp,
        },
      });
    } catch (err) {
      console.error(`[RTCClient] Failed to handle offer from EdgeGate:`, err);
      this.events.onError?.(new Error(`Failed to handle offer: ${err}`));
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
      // Create RTCIceCandidate - the browser requires at least one of sdpMid or sdpMLineIndex
      // If both are missing, we can't add the candidate
      if ((!sdpMid || sdpMid === "") && (sdpMLineIndex === null || sdpMLineIndex === undefined)) {
        console.warn(`[RTCClient] ICE candidate missing both sdpMid and sdpMLineIndex, skipping: ${candidate.substring(0, 50)}...`);
        return; // Can't add candidate without m-line info
      }
      
      const iceCandidateInit: RTCIceCandidateInit = {
        candidate: candidate,
      };
      
      // Only include sdpMid if it's provided and not empty
      if (sdpMid && sdpMid !== "") {
        iceCandidateInit.sdpMid = sdpMid;
      }
      // Only include sdpMLineIndex if it's provided
      if (sdpMLineIndex !== null && sdpMLineIndex !== undefined) {
        iceCandidateInit.sdpMLineIndex = sdpMLineIndex;
      }
      
      await pc.addIceCandidate(iceCandidateInit);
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
