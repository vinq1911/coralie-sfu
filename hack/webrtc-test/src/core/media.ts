/**
 * Media client for local audio/video capture.
 * Purpose: getUserMedia, enable/disable tracks.
 */

export class MediaClient {
  private localStream: MediaStream | null = null;

  /**
   * Get local media stream (audio and/or video).
   */
  async getMediaStream(
    constraints?: MediaStreamConstraints
  ): Promise<MediaStream> {
    if (this.localStream) {
      console.log("[MediaClient] Reusing existing media stream");
      return this.localStream;
    }

    const mediaConstraints: MediaStreamConstraints = constraints || {
      audio: true,
      video: { width: 1280, height: 720 },
    };

    console.log("[MediaClient] Requesting media with constraints:", JSON.stringify(mediaConstraints));
    console.log("[MediaClient] Available devices:", await this.checkDevices());

    try {
      this.localStream = await navigator.mediaDevices.getUserMedia(
        mediaConstraints
      );
      const tracks = this.localStream.getTracks();
      console.log("[MediaClient] Media stream obtained:", {
        audioTracks: tracks.filter(t => t.kind === "audio").length,
        videoTracks: tracks.filter(t => t.kind === "video").length,
        totalTracks: tracks.length,
      });
      tracks.forEach(track => {
        console.log("[MediaClient] Track:", track.kind, track.id, track.label, track.enabled ? "enabled" : "disabled");
      });
      return this.localStream;
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      console.error("[MediaClient] getUserMedia failed:", error);
      console.error("[MediaClient] Error name:", error.name);
      console.error("[MediaClient] Error message:", error.message);
      if (error.name === "NotAllowedError") {
        throw new Error(`Permission denied: Please allow camera/microphone access in your browser settings`);
      } else if (error.name === "NotFoundError") {
        throw new Error(`No media devices found: Please connect a camera/microphone`);
      } else if (error.name === "NotReadableError") {
        throw new Error(`Device not readable: Another application may be using the camera/microphone`);
      }
      throw new Error(`Failed to get media: ${error.message}`);
    }
  }

  /**
   * Check available media devices (for logging).
   */
  private async checkDevices(): Promise<MediaDeviceInfo[]> {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices;
    } catch (err) {
      console.warn("[MediaClient] Failed to enumerate devices:", err);
      return [];
    }
  }

  /**
   * Stop all local tracks and release stream.
   */
  async stop(): Promise<void> {
    if (!this.localStream) return;

    this.localStream.getTracks().forEach((track) => track.stop());
    this.localStream = null;
  }

  /**
   * Enable/disable audio tracks.
   */
  setAudioEnabled(enabled: boolean): void {
    if (!this.localStream) return;
    this.localStream.getAudioTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }

  /**
   * Enable/disable video tracks.
   */
  setVideoEnabled(enabled: boolean): void {
    if (!this.localStream) return;
    this.localStream.getVideoTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }

  /**
   * Get local stream for rendering.
   */
  getLocalStream(): MediaStream | null {
    return this.localStream;
  }
}
