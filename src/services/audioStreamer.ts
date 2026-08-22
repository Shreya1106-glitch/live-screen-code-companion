/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LiveClient } from './liveClient';
import {
  arrayBufferToBase64,
  calculateRMSVolume,
  downsampleBuffer,
  float32ToInt16PCM,
} from './audioUtils';

export interface AudioStreamerCallbacks {
  onVolumeChange?: (volume: number) => void;
  onError?: (err: Error) => void;
  onStreamStopped?: () => void;
}

export class AudioStreamerService {
  private mediaStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private isStreaming: boolean = false;
  private isMuted: boolean = false;
  private liveClient: LiveClient | null = null;
  private callbacks: AudioStreamerCallbacks = {};

  constructor(callbacks?: AudioStreamerCallbacks) {
    if (callbacks) this.callbacks = callbacks;
  }

  public setLiveClient(client: LiveClient | null): void {
    this.liveClient = client;
  }

  public setCallbacks(callbacks: AudioStreamerCallbacks): void {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  public isActive(): boolean {
    return this.isStreaming && !!this.mediaStream;
  }

  public getIsMuted(): boolean {
    return this.isMuted;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted && this.callbacks.onVolumeChange) {
      this.callbacks.onVolumeChange(0);
    }
  }

  /**
   * Start microphone audio capture and 16kHz PCM streaming.
   */
  public async startStreaming(): Promise<MediaStream> {
    if (this.isStreaming) {
      this.stopStreaming();
    }

    try {
      // Request mono audio with standard voice filters
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      this.mediaStream = stream;

      // Handle track endings
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.onended = () => {
          this.stopStreaming();
          if (this.callbacks.onStreamStopped) {
            this.callbacks.onStreamStopped();
          }
        };
      }

      // Initialize Web Audio pipeline
      const AudioContextClass =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      // Try 16000 directly if supported, otherwise create standard context and resample
      this.audioCtx = new AudioContextClass({ sampleRate: 16000 });
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }

      const actualSampleRate = this.audioCtx.sampleRate;
      this.sourceNode = this.audioCtx.createMediaStreamSource(stream);

      // 4096 buffer size at 16kHz gives ~256ms chunk latency, optimal balance of network efficiency and low latency
      const bufferSize = 4096;
      this.processorNode = this.audioCtx.createScriptProcessor(bufferSize, 1, 1);

      this.processorNode.onaudioprocess = (event: AudioProcessingEvent) => {
        if (!this.isStreaming || this.isMuted) return;

        const inputChannelData = event.inputBuffer.getChannelData(0);

        // Compute mic volume meter
        const rmsVolume = calculateRMSVolume(inputChannelData);
        if (this.callbacks.onVolumeChange) {
          this.callbacks.onVolumeChange(rmsVolume);
        }

        // Resample to 16kHz if browser forced a higher rate (e.g. 44.1kHz / 48kHz)
        let pcmSamples: Float32Array;
        if (actualSampleRate !== 16000) {
          pcmSamples = downsampleBuffer(inputChannelData, actualSampleRate, 16000);
        } else {
          pcmSamples = inputChannelData;
        }

        // Convert Float32Array samples to 16-bit Little Endian Linear PCM ArrayBuffer
        const pcm16Buffer = float32ToInt16PCM(pcmSamples);

        // Convert to Base64
        const base64Audio = arrayBufferToBase64(pcm16Buffer);

        // Send over Gemini Live WebSocket
        if (this.liveClient) {
          this.liveClient.sendAudioChunk(base64Audio);
        }
      };

      this.sourceNode.connect(this.processorNode);
      this.processorNode.connect(this.audioCtx.destination);

      this.isStreaming = true;
      return stream;
    } catch (err: unknown) {
      const error = err instanceof Error ? err : new Error(String(err));
      this.stopStreaming();
      if (this.callbacks.onError) {
        this.callbacks.onError(error);
      }
      throw error;
    }
  }

  /**
   * Stop audio streaming and release mic hardware.
   */
  public stopStreaming(): void {
    if (this.processorNode) {
      this.processorNode.disconnect();
      this.processorNode.onaudioprocess = null;
      this.processorNode = null;
    }

    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      try {
        this.audioCtx.close();
      } catch {
        // Ignore
      }
      this.audioCtx = null;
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

    this.isStreaming = false;
    if (this.callbacks.onVolumeChange) {
      this.callbacks.onVolumeChange(0);
    }
  }
}
