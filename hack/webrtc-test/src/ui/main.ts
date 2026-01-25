/**
 * WebRTC Test Client - UI Entry Point
 * Purpose: Minimal UI for testing EdgeGateRTCSession.
 * This is a hack/test client; production UI should be in Admin UI.
 */

import { EdgeGateRTCSession } from "../core/client";
import { Identity } from "../core/identity";

// Status display helper
function showStatus(message: string, isError = false) {
  const statusEl = document.getElementById("status");
  if (!statusEl) return;
  statusEl.textContent = message;
  statusEl.className = "status " + (isError ? "error" : "ok");
  statusEl.style.display = "block";
}

// Main client instance
let client: EdgeGateRTCSession | null = null;
let identity: Identity | null = null;

async function connect() {
  try {
    showStatus("Connecting...");
    
    const edgeGateUrl = (document.getElementById("edgeGateUrl") as HTMLInputElement)?.value || "http://localhost:8080";
    const roomId = (document.getElementById("roomId") as HTMLInputElement)?.value || "test-room-1";
    const displayName = (document.getElementById("displayName") as HTMLInputElement)?.value || "Test User";

    // Generate identity if not already done
    if (!identity) {
      console.log("[main] Generating identity...");
      identity = await Identity.generate();
      console.log("[main] Identity generated");
    } else {
      console.log("[main] Reusing existing identity");
    }

    // Create session
    client = new EdgeGateRTCSession(edgeGateUrl, identity, {
      onConnected: () => {
        showStatus("Connected!");
        const connectBtn = document.getElementById("connectBtn") as HTMLButtonElement;
        const disconnectBtn = document.getElementById("disconnectBtn") as HTMLButtonElement;
        if (connectBtn) connectBtn.disabled = true;
        if (disconnectBtn) disconnectBtn.disabled = false;
      },
      onDisconnected: () => {
        showStatus("Disconnected");
        const connectBtn = document.getElementById("connectBtn") as HTMLButtonElement;
        const disconnectBtn = document.getElementById("disconnectBtn") as HTMLButtonElement;
        if (connectBtn) connectBtn.disabled = false;
        if (disconnectBtn) disconnectBtn.disabled = true;
        // Clear remote participants
        const participantsDiv = document.getElementById("participants");
        if (participantsDiv) {
          participantsDiv.innerHTML = "";
        }
      },
      onRemoteTrack: (participantId, track, receiver) => {
        console.log(`[main] Received remote track from ${participantId.substring(0, 8)}...: ${track.kind}`);
        renderRemoteTrack(participantId, track, receiver);
      },
      onError: (err) => {
        showStatus(`Error: ${err.message}`, true);
      },
    });

    // Connect
    await client.connect(roomId, displayName);

    // Get local media
    const localVideo = document.getElementById("localVideo") as HTMLVideoElement;
    if (localVideo && client) {
      const localStream = client.getLocalStream();
      if (localStream) {
        localVideo.srcObject = localStream;
      }
    }
  } catch (err) {
    showStatus(`Error: ${err instanceof Error ? err.message : String(err)}`, true);
  }
}

async function disconnect() {
  try {
    if (client) {
      await client.disconnect();
      client = null;
    }
    const localVideo = document.getElementById("localVideo") as HTMLVideoElement;
    if (localVideo) {
      localVideo.srcObject = null;
    }
    showStatus("Disconnected");
    const connectBtn = document.getElementById("connectBtn") as HTMLButtonElement;
    const disconnectBtn = document.getElementById("disconnectBtn") as HTMLButtonElement;
    if (connectBtn) connectBtn.disabled = false;
    if (disconnectBtn) disconnectBtn.disabled = true;
  } catch (err) {
    showStatus(`Error: ${err instanceof Error ? err.message : String(err)}`, true);
  }
}

// Track audio/video enabled state
let audioEnabled = true;
let videoEnabled = true;

// Track remote participants
const remoteStreams: Map<string, MediaStream> = new Map();

/**
 * Render a remote track from a participant.
 */
function renderRemoteTrack(participantId: string, track: MediaStreamTrack, receiver?: RTCRtpReceiver): void {
  const participantsDiv = document.getElementById("participants");
  if (!participantsDiv) return;

  // Get or create stream for this participant
  let stream = remoteStreams.get(participantId);
  if (!stream) {
    stream = new MediaStream();
    remoteStreams.set(participantId, stream);
  }

  // Add track to stream
  stream.addTrack(track);

  // Find or create container for this participant
  let container = document.getElementById(`participant-${participantId}`) as HTMLDivElement;
  if (!container) {
    container = document.createElement("div");
    container.id = `participant-${participantId}`;
    container.style.marginBottom = "20px";
    participantsDiv.appendChild(container);
  }

  // Find or create video element for this participant
  let videoEl = container.querySelector("video") as HTMLVideoElement;
  if (!videoEl) {
    const label = document.createElement("div");
    label.textContent = `Participant ${participantId.substring(0, 8)}...`;
    label.style.fontSize = "12px";
    label.style.marginBottom = "5px";
    label.style.color = "#666";

    videoEl = document.createElement("video");
    videoEl.autoplay = true;
    videoEl.playsInline = true;
    videoEl.style.width = "100%";
    videoEl.style.maxHeight = "300px";
    videoEl.style.background = "#000";
    videoEl.style.borderRadius = "4px";
    videoEl.style.marginTop = "10px";

    const statusEl = document.createElement("div");
    statusEl.id = `status-${participantId}`;
    statusEl.style.fontSize = "10px";
    statusEl.style.color = "#999";
    statusEl.style.marginTop = "5px";

    const codecEl = document.createElement("div");
    codecEl.id = `codec-${participantId}`;
    codecEl.style.fontSize = "10px";
    codecEl.style.color = "#666";
    codecEl.style.marginTop = "2px";

    container.appendChild(label);
    container.appendChild(videoEl);
    container.appendChild(statusEl);
    container.appendChild(codecEl);
  }

  // Update video source
  videoEl.srcObject = stream;

  // Log track and stream state for debugging
  console.log(`[main] Rendering track for participant ${participantId.substring(0, 8)}...:`, {
    trackId: track.id,
    trackKind: track.kind,
    trackEnabled: track.enabled,
    trackReadyState: track.readyState,
    streamTracks: stream.getTracks().length,
    videoElementReady: videoEl.readyState,
  });

  // Display codec information for video tracks
  if (track.kind === "video" && receiver) {
    const codecEl = document.getElementById(`codec-${participantId}`);
    if (codecEl) {
      try {
        const params = receiver.getParameters();
        if (params.codecs && params.codecs.length > 0) {
          const codecMime = params.codecs[0].mimeType;
          codecEl.textContent = `Codec: ${codecMime}`;
          
          // Check if H.264 is supported (EdgeGate requires H.264-only for video)
          if (!codecMime.toLowerCase().includes("h264") && !codecMime.toLowerCase().includes("avc")) {
            codecEl.style.color = "#d32f2f";
            codecEl.textContent += " (⚠️ Non-H.264 - may be rejected by EdgeGate)";
          } else {
            codecEl.style.color = "#2e7d32";
          }
        } else {
          codecEl.textContent = "Codec: unknown";
        }
      } catch (err) {
        console.warn(`[main] Failed to get codec info: ${err}`);
        codecEl.textContent = "Codec: unavailable";
      }
    }
  }

  // Ensure video element plays
  videoEl.play().catch(err => {
    console.error(`[main] Failed to play video for participant ${participantId.substring(0, 8)}...:`, err);
  });

  // Handle track ended
  track.onended = () => {
    console.log(`[main] Remote track ended from ${participantId.substring(0, 8)}...`);
    stream.removeTrack(track);
    if (stream.getTracks().length === 0) {
      remoteStreams.delete(participantId);
    }
  };

  // Handle track mute/unmute
  track.onmute = () => {
    console.log(`[main] Track muted: ${track.kind} from ${participantId.substring(0, 8)}...`);
  };
  
  track.onunmute = () => {
    console.log(`[main] Track unmuted: ${track.kind} from ${participantId.substring(0, 8)}...`);
  };
}

/**
 * Remove a remote participant's media elements.
 */
function removeRemoteParticipant(participantId: string): void {
  const container = document.getElementById(`participant-${participantId}`);
  if (container) {
    container.remove();
  }
  remoteStreams.delete(participantId);
}

/**
 * Update connection status display.
 */
function updateConnectionStatus(connectionState: RTCPeerConnectionState, iceConnectionState: RTCIceConnectionState): void {
  const statusEl = document.getElementById("status");
  if (!statusEl) return;
  
  const statusText = `Connection: ${connectionState} | ICE: ${iceConnectionState}`;
  statusEl.textContent = statusText;
  statusEl.className = "status " + (connectionState === "connected" ? "ok" : connectionState === "failed" ? "error" : "");
  statusEl.style.display = "block";
}

function toggleAudio() {
  if (!client) return;
  audioEnabled = !audioEnabled;
  client.setAudioEnabled(audioEnabled);
  const btn = document.getElementById("audioBtn") as HTMLButtonElement;
  if (btn) {
    btn.textContent = audioEnabled ? "🔊 Mute Audio" : "🔇 Unmute Audio";
  }
}

function toggleVideo() {
  if (!client) return;
  videoEnabled = !videoEnabled;
  client.setVideoEnabled(videoEnabled);
  const btn = document.getElementById("videoBtn") as HTMLButtonElement;
  if (btn) {
    btn.textContent = videoEnabled ? "📹 Stop Video" : "📹 Start Video";
  }
}

// Attach event handlers
document.addEventListener("DOMContentLoaded", () => {
  const connectBtn = document.getElementById("connectBtn");
  const disconnectBtn = document.getElementById("disconnectBtn");
  const audioBtn = document.getElementById("audioBtn");
  const videoBtn = document.getElementById("videoBtn");

  if (connectBtn) {
    connectBtn.addEventListener("click", connect);
  }
  if (disconnectBtn) {
    disconnectBtn.addEventListener("click", disconnect);
  }
  if (audioBtn) {
    audioBtn.addEventListener("click", toggleAudio);
  }
  if (videoBtn) {
    videoBtn.addEventListener("click", toggleVideo);
  }
});

// Note: Event handlers are attached via addEventListener in DOMContentLoaded.
// No need to export to window since we're not using inline onclick handlers.
