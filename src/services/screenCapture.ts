/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LiveClient } from './liveClient';

export interface ScreenCaptureOptions {
  fps?: number;
  maxWidth?: number;
  maxHeight?: number;
  quality?: number; // 0.1 to 1.0 (default 0.75)
}

export interface FrameSampleMeta {
  width: number;
  height: number;
  sizeBytes: number;
  timestamp: number;
  dataUrl: string;
}

export class ScreenCaptureService {
  private mediaStream: MediaStream | null = null;
  private videoElement: HTMLVideoElement | null = null;
  private canvasElement: HTMLCanvasElement | null = null;
  private canvasCtx: CanvasRenderingContext2D | null = null;
  private sampleTimer: number | null = null;
  private isCapturing: boolean = false;
  private liveClient: LiveClient | null = null;

  // Configuration
  private fps: number = 1.0;
  private maxWidth: number = 1280;
  private maxHeight: number = 720;
  private quality: number = 0.75;

  // Callbacks
  private onFrameSampled?: (meta: FrameSampleMeta) => void;
  private onStreamStopped?: () => void;
  private onError?: (err: Error) => void;

  constructor(options?: ScreenCaptureOptions) {
    if (options?.fps) this.fps = options.fps;
    if (options?.maxWidth) this.maxWidth = options.maxWidth;
    if (options?.maxHeight) this.maxHeight = options.maxHeight;
    if (options?.quality) this.quality = options.quality;

    this.videoElement = document.createElement('video');
    this.videoElement.autoplay = true;
    this.videoElement.playsInline = true;
    this.videoElement.muted = true;

    this.canvasElement = document.createElement('canvas');
    this.canvasCtx = this.canvasElement.getContext('2d', { alpha: false });
  }

  public setLiveClient(client: LiveClient | null): void {
    this.liveClient = client;
  }

  public setCallbacks(callbacks: {
    onFrameSampled?: (meta: FrameSampleMeta) => void;
    onStreamStopped?: () => void;
    onError?: (err: Error) => void;
  }): void {
    this.onFrameSampled = callbacks.onFrameSampled;
    this.onStreamStopped = callbacks.onStreamStopped;
    this.onError = callbacks.onError;
  }

  public setFps(fps: number): void {
    this.fps = Math.max(0.2, Math.min(5, fps));
    if (this.isCapturing) {
      this.restartSamplingLoop();
    }
  }

  public isActive(): boolean {
    return this.isCapturing && !!this.mediaStream;
  }

  public getMediaStream(): MediaStream | null {
    return this.mediaStream;
  }

  /**
   * Start screen capture using navigator.mediaDevices.getDisplayMedia.
   */
  public async startCapture(): Promise<MediaStream> {
    if (this.isCapturing) {
      this.stopCapture();
    }

    try {
      // Request screen stream with video cursor
      const displayMediaOptions: DisplayMediaStreamOptions = {
        video: {
          displaySurface: 'monitor',
          frameRate: { ideal: 15, max: 30 },
        },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getDisplayMedia(displayMediaOptions);
      this.mediaStream = stream;

      // Handle user stopping screen share from browser banner
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          this.stopCapture();
          if (this.onStreamStopped) this.onStreamStopped();
        };
      }

      if (this.videoElement) {
        this.videoElement.srcObject = stream;
        await this.videoElement.play();
      }

      this.isCapturing = true;
      this.startSamplingLoop();

      return stream;
    } catch (err: unknown) {
      const error = err instanceof Error ? err : new Error(String(err));
      this.stopCapture();
      if (this.onError) this.onError(error);
      throw error;
    }
  }

  /**
   * Start periodic frame capture loop at specified FPS (default 1 FPS).
   */
  private startSamplingLoop(): void {
    if (this.sampleTimer !== null) {
      clearInterval(this.sampleTimer);
    }

    const intervalMs = Math.round(1000 / this.fps);
    // Trigger first frame immediately
    this.captureAndSendSingleFrame();

    this.sampleTimer = window.setInterval(() => {
      this.captureAndSendSingleFrame();
    }, intervalMs);
  }

  private restartSamplingLoop(): void {
    if (this.sampleTimer !== null) {
      clearInterval(this.sampleTimer);
      this.sampleTimer = null;
    }
    if (this.isCapturing) {
      this.startSamplingLoop();
    }
  }

  /**
   * Samples a single video frame from the active stream, downscales it to max 1280x720,
   * converts to JPEG, and sends it to the Gemini Live WebSocket.
   */
  public captureAndSendSingleFrame(): void {
    if (!this.videoElement || !this.canvasElement || !this.canvasCtx) return;
    if (this.videoElement.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;

    const sourceWidth = this.videoElement.videoWidth;
    const sourceHeight = this.videoElement.videoHeight;
    if (sourceWidth === 0 || sourceHeight === 0) return;

    // Calculate downscaled resolution preserving aspect ratio (max 1280x720)
    let targetWidth = sourceWidth;
    let targetHeight = sourceHeight;

    if (targetWidth > this.maxWidth || targetHeight > this.maxHeight) {
      const widthRatio = this.maxWidth / targetWidth;
      const heightRatio = this.maxHeight / targetHeight;
      const scale = Math.min(widthRatio, heightRatio);
      targetWidth = Math.round(targetWidth * scale);
      targetHeight = Math.round(targetHeight * scale);
    }

    // Set canvas dimensions
    this.canvasElement.width = targetWidth;
    this.canvasElement.height = targetHeight;

    // Draw downscaled frame
    this.canvasCtx.imageSmoothingEnabled = true;
    this.canvasCtx.imageSmoothingQuality = 'high';
    this.canvasCtx.drawImage(this.videoElement, 0, 0, targetWidth, targetHeight);

    // Export as JPEG
    const dataUrl = this.canvasElement.toDataURL('image/jpeg', this.quality);
    const base64Data = dataUrl.replace(/^data:image\/jpeg;base64,/, '');

    // Send over active Live WebSocket
    if (this.liveClient) {
      this.liveClient.sendVideoFrame(base64Data, targetWidth, targetHeight);
    }

    // Notify listeners for UI rendering / diagnostics
    if (this.onFrameSampled) {
      this.onFrameSampled({
        width: targetWidth,
        height: targetHeight,
        sizeBytes: Math.round((base64Data.length * 3) / 4),
        timestamp: Date.now(),
        dataUrl,
      });
    }
  }

  /**
   * Render a custom code canvas as a synthetic screen frame (for demo or testing without screen share).
   */
  public sendSyntheticCodeFrame(
    code: string,
    filename: string = 'App.tsx',
    language: string = 'typescript'
  ): void {
    if (!this.canvasElement || !this.canvasCtx) return;

    const targetWidth = 1280;
    const targetHeight = 720;
    this.canvasElement.width = targetWidth;
    this.canvasElement.height = targetHeight;

    const ctx = this.canvasCtx;

    // Dark IDE background
    ctx.fillStyle = '#0f172a'; // slate-900
    ctx.fillRect(0, 0, targetWidth, targetHeight);

    // Window top bar
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, targetWidth, 40);

    // Window controls
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(20, 20, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(40, 20, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(60, 20, 6, 0, Math.PI * 2);
    ctx.fill();

    // Tab title
    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px monospace';
    ctx.fillText(`${filename} [${language}] — Live IDE Frame`, 90, 25);

    // Code lines rendering with line numbers
    const lines = code.split('\n');
    const startY = 80;
    const lineHeight = 24;

    ctx.font = '16px "Fira Code", monospace, Consolas';

    lines.forEach((line, index) => {
      const y = startY + index * lineHeight;
      if (y > targetHeight - 40) return;

      // Line number
      ctx.fillStyle = '#475569';
      const lineNumStr = String(index + 1).padStart(3, ' ');
      ctx.fillText(lineNumStr, 20, y);

      // Divider
      ctx.fillStyle = '#334155';
      ctx.fillRect(60, y - 16, 1, lineHeight);

      // Syntax highlight basic heuristic
      if (line.includes('//') || line.includes('/*')) {
        ctx.fillStyle = '#64748b'; // comments
      } else if (line.includes('error') || line.includes('Error') || line.includes('throw') || line.includes('TypeError')) {
        ctx.fillStyle = '#f87171'; // red errors
      } else if (line.includes('const') || line.includes('let') || line.includes('import') || line.includes('function') || line.includes('return')) {
        ctx.fillStyle = '#60a5fa'; // blue keywords
      } else {
        ctx.fillStyle = '#e2e8f0'; // white text
      }

      ctx.fillText(line, 80, y);
    });

    // Watermark
    ctx.fillStyle = '#38bdf8';
    ctx.font = '12px sans-serif';
    ctx.fillText('Gemini Multimodal Live Stream 1 FPS • Screen Capture Active', 20, targetHeight - 20);

    const dataUrl = this.canvasElement.toDataURL('image/jpeg', 0.85);
    const base64Data = dataUrl.replace(/^data:image\/jpeg;base64,/, '');

    if (this.liveClient) {
      this.liveClient.sendVideoFrame(base64Data, targetWidth, targetHeight);
    }

    if (this.onFrameSampled) {
      this.onFrameSampled({
        width: targetWidth,
        height: targetHeight,
        sizeBytes: Math.round((base64Data.length * 3) / 4),
        timestamp: Date.now(),
        dataUrl,
      });
    }
  }

  /**
   * Stop screen capture and release tracks.
   */
  public stopCapture(): void {
    if (this.sampleTimer !== null) {
      clearInterval(this.sampleTimer);
      this.sampleTimer = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore
        }
      });
      this.mediaStream = null;
    }

    if (this.videoElement) {
      this.videoElement.srcObject = null;
    }

    this.isCapturing = false;
  }
}
