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
