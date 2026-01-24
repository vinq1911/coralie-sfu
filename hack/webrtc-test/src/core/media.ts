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
      return this.localStream;
    }

    const mediaConstraints: MediaStreamConstraints = constraints || {
      audio: true,
      video: { width: 1280, height: 720 },
    };

    try {
      this.localStream = await navigator.mediaDevices.getUserMedia(
        mediaConstraints
      );
      return this.localStream;
    } catch (err) {
      throw new Error(`Failed to get media: ${err}`);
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
