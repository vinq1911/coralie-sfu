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
  private pendingICECandidates: Array<{candidate: string, sdpMid: string | null, sdpMLineIndex: number | null}> = []; // Buffer for ICE candidates received before PC is created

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
        this.events.onParticipantJoined?.(
          msg.data?.participant_id,
          msg.data?.display_name
        );
        // In SFU model, EdgeGate will handle forwarding tracks from new participants
        console.log(`[RTCClient] New participant joined: ${msg.data?.participant_id.substring(0, 8)}... (EdgeGate will forward their tracks)`);
        break;

      case "participant-left":
        this.events.onParticipantLeft?.(msg.data?.participant_id);
        this.closePeerConnection(msg.data?.participant_id);
        break;

      case "offer":
        // Handle offer from EdgeGate (SFU model: EdgeGate is always the offerer)
        const offerFrom = msg.data?.from || "edgegate";
        console.log(`[RTCClient] Received offer from ${offerFrom}`);
        await this.handleOfferFromEdgeGate(offerFrom, msg.data?.sdp);
        break;

      case "answer":
        // In SFU model, we don't receive answers from other participants
        // (we only send answers to EdgeGate)
        console.log(`[RTCClient] WARNING: Received answer message, but in SFU model we only send answers to EdgeGate`);
        break;

      case "ice":
        // Handle ICE candidate from EdgeGate
        console.log(`[RTCClient] Received ICE candidate from EdgeGate`);
        const pcKey = "edgegate";
        const pc = this.peerConnections.get(pcKey);
        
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
          await this.handleICECandidate(pcKey, msg.data?.candidate, msg.data?.sdp_mid, msg.data?.sdp_mline_index);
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
        // For now, we'll use a generic identifier - this will be improved when EdgeGate sends participant info
        const participantId = "remote"; // TODO: Extract actual participant ID from track metadata
        console.log(`[RTCClient] Received remote track from EdgeGate: ${event.track.kind}`);
        this.events.onRemoteTrack?.(participantId, event.track);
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

      // Handle connection state changes
      pc.onconnectionstatechange = () => {
        const currentPC = this.peerConnections.get(pcKey);
        if (currentPC) {
          console.log(`[RTCClient] Connection state with EdgeGate: ${currentPC.connectionState}`);
        }
      };

      this.peerConnections.set(pcKey, pc);
      
      // Process any pending ICE candidates that arrived before the PC was created
      for (const pendingCandidate of this.pendingICECandidates) {
        await this.handleICECandidate(pcKey, pendingCandidate.candidate, pendingCandidate.sdpMid, pendingCandidate.sdpMLineIndex);
      }
      this.pendingICECandidates = []; // Clear buffer
    }

    try {
      // Verify offer has ICE credentials (should have them since server waits for gathering)
      if (!sdp.includes("ice-ufrag") || !sdp.includes("ice-pwd")) {
        console.warn(`[RTCClient] WARNING: Offer SDP missing ICE credentials!`);
        console.warn(`[RTCClient] Offer SDP preview: ${sdp.substring(0, 300)}...`);
      } else {
        console.log(`[RTCClient] Offer SDP has ICE credentials ✓`);
      }
      
      // Set remote description (EdgeGate's offer)
      await pc.setRemoteDescription(new RTCSessionDescription({ type: "offer", sdp }));
      console.log(`[RTCClient] Set remote description (offer), ICE gathering state: ${pc.iceGatheringState}`);
      
      // Create answer (contains our tracks)
      // The browser should automatically add ICE credentials to the answer
      const answer = await pc.createAnswer();
      console.log(`[RTCClient] Created answer, checking for ICE credentials...`);
      
      // Check if answer already has credentials (sometimes they're added during createAnswer)
      if (answer.sdp && (!answer.sdp.includes("ice-ufrag") || !answer.sdp.includes("ice-pwd"))) {
        console.warn(`[RTCClient] Answer SDP missing credentials after createAnswer, will wait for setLocalDescription...`);
      } else if (answer.sdp) {
        console.log(`[RTCClient] Answer SDP already has ICE credentials ✓`);
      }
      
      // Set local description - this should trigger ICE gathering and add credentials
      await pc.setLocalDescription(answer);
      console.log(`[RTCClient] Set local description (answer), ICE gathering state: ${pc.iceGatheringState}`);
      
      // Immediately check if credentials were added
      const immediateSDP = pc.localDescription?.sdp || "";
      if (immediateSDP.includes("ice-ufrag") && immediateSDP.includes("ice-pwd")) {
        console.log(`[RTCClient] SDP has ICE credentials immediately after setLocalDescription ✓`);
      } else {
        console.warn(`[RTCClient] SDP still missing credentials after setLocalDescription, will wait...`);
      }
      
      // Check if SDP has ICE credentials (ice-ufrag/ice-pwd)
      const checkSDPHasCredentials = (sdp: string): boolean => {
        return sdp.includes("ice-ufrag") && sdp.includes("ice-pwd");
      };
      
      // Wait for ICE gathering to start and credentials to be added
      // The browser should add credentials when setLocalDescription is called,
      // but sometimes it takes a moment for the SDP to be updated
      await new Promise<void>((resolve) => {
        // Check immediately
        const initialSDP = pc.localDescription?.sdp || "";
        if (checkSDPHasCredentials(initialSDP)) {
          console.log(`[RTCClient] SDP already has ICE credentials`);
          resolve();
          return;
        }
        
        let resolved = false;
        
        // Listen for ICE gathering state changes
        const checkState = () => {
          const currentSDP = pc.localDescription?.sdp || "";
          const hasCredentials = checkSDPHasCredentials(currentSDP);
          console.log(`[RTCClient] ICE gathering state: ${pc.iceGatheringState}, has credentials: ${hasCredentials}`);
          
          // Resolve when we have credentials OR when gathering completes
          if ((hasCredentials || pc.iceGatheringState === "complete") && !resolved) {
            resolved = true;
            pc.removeEventListener("icegatheringstatechange", checkState);
            resolve();
          }
        };
        
        pc.addEventListener("icegatheringstatechange", checkState);
        
        // Also poll the SDP periodically in case credentials are added without state change
        const pollInterval = setInterval(() => {
          if (resolved) {
            clearInterval(pollInterval);
            return;
          }
          
          const currentSDP = pc.localDescription?.sdp || "";
          if (checkSDPHasCredentials(currentSDP)) {
            resolved = true;
            pc.removeEventListener("icegatheringstatechange", checkState);
            clearInterval(pollInterval);
            console.log(`[RTCClient] SDP credentials detected via polling`);
            resolve();
          }
        }, 100); // Check every 100ms
        
        // Timeout after 2 seconds
        setTimeout(() => {
          if (!resolved) {
            resolved = true;
            pc.removeEventListener("icegatheringstatechange", checkState);
            clearInterval(pollInterval);
            const finalSDP = pc.localDescription?.sdp || "";
            if (checkSDPHasCredentials(finalSDP)) {
              console.log(`[RTCClient] Timeout but SDP has credentials`);
            } else {
              console.error(`[RTCClient] ERROR: Timeout and SDP still missing credentials! State: ${pc.iceGatheringState}`);
            }
            resolve();
          }
        }, 2000);
      });
      
      // Get the updated SDP with ICE credentials
      let finalAnswer = pc.localDescription;
      if (!finalAnswer) {
        throw new Error("Local description not set");
      }
      
      // Verify SDP has ICE credentials
      if (!finalAnswer.sdp.includes("ice-ufrag") || !finalAnswer.sdp.includes("ice-pwd")) {
        console.error(`[RTCClient] ERROR: Answer SDP missing ICE credentials after wait!`);
        console.error(`[RTCClient] SDP preview: ${finalAnswer.sdp.substring(0, 300)}...`);
        console.error(`[RTCClient] Full SDP length: ${finalAnswer.sdp.length}`);
        console.error(`[RTCClient] ICE gathering state: ${pc.iceGatheringState}`);
        console.error(`[RTCClient] Connection state: ${pc.connectionState}`);
        console.error(`[RTCClient] Signaling state: ${pc.signalingState}`);
        
        // Try to force ICE gathering by creating a new answer
        // This is a workaround for browsers that don't add credentials immediately
        console.warn(`[RTCClient] Attempting workaround: creating new answer...`);
        try {
          const newAnswer = await pc.createAnswer();
          await pc.setLocalDescription(newAnswer);
          
          // Wait a bit for credentials to be added
          await new Promise(resolve => setTimeout(resolve, 500));
          
          const updatedAnswer = pc.localDescription;
          if (updatedAnswer && (updatedAnswer.sdp.includes("ice-ufrag") && updatedAnswer.sdp.includes("ice-pwd"))) {
            console.log(`[RTCClient] Workaround succeeded: new answer has credentials ✓`);
            finalAnswer = updatedAnswer;
          } else {
            console.error(`[RTCClient] Workaround failed: still missing credentials`);
          }
        } catch (err) {
          console.error(`[RTCClient] Workaround failed with error:`, err);
        }
      } else {
        console.log(`[RTCClient] Answer SDP has ICE credentials ✓`);
      }
      
      console.log(`[RTCClient] Sending answer to EdgeGate (ICE gathering: ${pc.iceGatheringState})`);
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
