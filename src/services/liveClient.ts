/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BidiServerContentMessage,
  BidiSetupMessage,
  DiagnosticLog,
  LiveConnectionState,
  LiveSessionConfig,
  StreamTelemetry,
} from '../types';
import { base64ToFloat32PCM, calculateRMSVolume } from './audioUtils';

export interface LiveClientCallbacks {
  onStateChange: (state: LiveConnectionState) => void;
  onLog: (log: DiagnosticLog) => void;
  onTelemetryUpdate: (telemetry: Partial<StreamTelemetry>) => void;
  onTranscript: (text: string, isUser: boolean) => void;
  onInterventionDetected: (text: string) => void;
  onInterrupted: () => void;
  onError: (error: Error | string) => void;
}

export class LiveClient {
  private ws: WebSocket | null = null;
  private config: LiveSessionConfig;
  private callbacks: LiveClientCallbacks;
  private state: LiveConnectionState = 'DISCONNECTED';

  // Web Audio Context for Gemini Output Playback (24kHz standard for Gemini Live audio)
  private outputAudioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private nextPlayTime: number = 0;
  private activeAudioSources: AudioBufferSourceNode[] = [];
  private isMuted: boolean = false;
  private volume: number = 1.0;

  // Telemetry counters
  private audioBytesReceived: number = 0;
  private audioChunksSent: number = 0;
  private videoFramesSent: number = 0;
  private lastPingTime: number = 0;
  private latencyMs: number = 0;

  constructor(config: LiveSessionConfig, callbacks: LiveClientCallbacks) {
    this.config = config;
    this.callbacks = callbacks;
  }

  public updateConfig(newConfig: Partial<LiveSessionConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  public getState(): LiveConnectionState {
    return this.state;
  }

  private setState(state: LiveConnectionState): void {
    this.state = state;
    this.callbacks.onStateChange(state);
  }

  private log(
    direction: 'IN' | 'OUT' | 'SYS' | 'ERR',
    type: 'SETUP' | 'AUDIO' | 'VIDEO' | 'TEXT' | 'INTERRUPTION' | 'ERROR' | 'INFO',
    summary: string,
    payloadSize?: number,
    details?: unknown
  ): void {
    const logItem: DiagnosticLog = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: Date.now(),
      direction,
      type,
      summary,
      payloadSize,
      details,
    };
    this.callbacks.onLog(logItem);
  }

  /**
   * Initializes the Web Audio Context for 24kHz audio playback.
   */
  private initAudioOutput(): void {
    if (!this.outputAudioCtx || this.outputAudioCtx.state === 'closed') {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.outputAudioCtx = new AudioCtxClass({ sampleRate: 24000 });
      this.gainNode = this.outputAudioCtx.createGain();
      this.gainNode.gain.value = this.isMuted ? 0 : this.volume;
      this.gainNode.connect(this.outputAudioCtx.destination);
      this.nextPlayTime = this.outputAudioCtx.currentTime;
    }
    if (this.outputAudioCtx.state === 'suspended') {
      this.outputAudioCtx.resume().catch((err) => {
        console.warn('AudioContext resume error:', err);
      });
    }
  }

  /**
   * Connect to Gemini Live API WebSocket endpoint.
   */
  public async connect(): Promise<void> {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.setState('CONNECTING');
    this.initAudioOutput();

    let wsUrl: string;
    if (this.config.useProxy) {
      // Connect to full-stack Node/Express server proxy (keeps API key secure on server)
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      wsUrl = `${protocol}//${window.location.host}/ws/live`;
    } else {
      // Direct connection to Google Gemini Live API
      const apiKey = this.config.apiKey || '';
      if (!apiKey) {
        throw new Error('GEMINI_API_KEY is required for direct client connection.');
      }
      wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${apiKey}`;
    }

    this.log('SYS', 'INFO', `Connecting to WebSocket: ${this.config.useProxy ? 'Server Proxy (/ws/live)' : 'Gemini Bidi Direct API'}`);

    try {
      this.ws = new WebSocket(wsUrl);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.setState('ERROR');
      this.log('ERR', 'ERROR', `WebSocket creation failed: ${msg}`);
      this.callbacks.onError(msg);
      return;
    }

    this.ws.onopen = () => {
      this.setState('HANDSHAKING');
      this.log('SYS', 'INFO', 'WebSocket connection established. Sending initial setup handshake...');
      this.sendSetupHandshake();
    };

    this.ws.onmessage = async (event: MessageEvent) => {
      let rawData: string;
      if (typeof event.data === 'string') {
        rawData = event.data;
      } else if (event.data instanceof Blob) {
        rawData = await event.data.text();
      } else if (event.data instanceof ArrayBuffer) {
        rawData = new TextDecoder().decode(event.data);
      } else {
        rawData = String(event.data);
      }

      this.handleIncomingMessage(rawData);
    };

    this.ws.onerror = (event: Event) => {
      console.error('LiveClient WebSocket error:', event);
      this.log('ERR', 'ERROR', 'WebSocket connection error');
      this.callbacks.onError('WebSocket connection encountered an error');
    };

    this.ws.onclose = (event: CloseEvent) => {
      this.log('SYS', 'INFO', `WebSocket connection closed (code: ${event.code}, reason: ${event.reason || 'Normal'})`);
      this.stopPlayback();
      this.setState('DISCONNECTED');
    };
  }

  /**
   * Sends the initial setup handshake frame to Gemini.
   */
  private sendSetupHandshake(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const setupFrame: BidiSetupMessage = {
      setup: {
        model: this.config.model || 'models/gemini-2.0-flash-exp',
        generationConfig: {
          responseModalities: this.config.enableAudioOutput ? ['AUDIO'] : ['TEXT'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: this.config.voiceName || 'Zephyr',
              },
            },
          },
          temperature: 0.4,
          topP: 0.95,
        },
        systemInstruction: {
          parts: [
            {
              text: this.config.systemInstruction,
            },
          ],
        },
      },
    };

    const payload = JSON.stringify(setupFrame);
    this.ws.send(payload);
    this.log('OUT', 'SETUP', `Setup frame sent: Model ${setupFrame.setup.model}, Voice: ${this.config.voiceName}`, payload.length);
  }

  /**
   * Parses and routes incoming WebSocket messages from Gemini.
   */
  private handleIncomingMessage(rawData: string): void {
    try {
      const data: BidiServerContentMessage = JSON.parse(rawData);

      // 1. Setup confirmation
      if (data.setupComplete) {
        this.setState('STREAMING');
        this.log('IN', 'SETUP', 'Handshake completed: Live session ready for realtime multimodal input');
        return;
      }

      // 2. Server content / Model turn
      if (data.serverContent) {
        // Interruption signal (User started talking while model was responding)
        if (data.serverContent.interrupted) {
          this.log('IN', 'INTERRUPTION', 'Model response interrupted by user input');
          this.handleInterruption();
          return;
        }

        // Transcription of user or model speech
        if (data.serverContent.outputTranscription?.text) {
          const text = data.serverContent.outputTranscription.text;
          this.log('IN', 'TEXT', `Model Spoken: "${text}"`);
          this.callbacks.onTranscript(text, false);
          this.callbacks.onInterventionDetected(text);
        }

        if (data.serverContent.inputTranscription?.text) {
          const text = data.serverContent.inputTranscription.text;
          this.log('IN', 'TEXT', `User Input: "${text}"`);
          this.callbacks.onTranscript(text, true);
        }

        // Model Output Parts (Audio and/or Text)
        if (data.serverContent.modelTurn?.parts) {
          for (const part of data.serverContent.modelTurn.parts) {
            // Audio Part (PCM 24kHz)
            if (part.inlineData && part.inlineData.data) {
              const audioBase64 = part.inlineData.data;
              this.audioBytesReceived += audioBase64.length;
              this.callbacks.onTelemetryUpdate({
                audioBytesReceived: this.audioBytesReceived,
              });

              if (this.config.enableAudioOutput && !this.isMuted) {
                this.playAudioChunk(audioBase64);
              }
            }

            // Text Part (if textual explanation was generated)
            if (part.text) {
              this.log('IN', 'TEXT', `Assistant Text: ${part.text.substring(0, 100)}...`);
              this.callbacks.onTranscript(part.text, false);
              this.callbacks.onInterventionDetected(part.text);
            }
          }
        }

        if (data.serverContent.turnComplete) {
          this.log('IN', 'INFO', 'Model turn complete');
        }
        return;
      }

      // 3. Error message from server
      if (data.error) {
        this.log('ERR', 'ERROR', `Server error ${data.error.code}: ${data.error.message}`);
        this.callbacks.onError(`Gemini API Error: ${data.error.message}`);
      }
    } catch (err: unknown) {
      console.warn('Failed to parse Gemini Live WS message:', err, rawData.substring(0, 200));
    }
  }

  /**
   * Plays a 24kHz Little-Endian PCM audio chunk with gapless scheduling.
   */
  private playAudioChunk(base64PCM: string): void {
    if (!this.outputAudioCtx || this.outputAudioCtx.state === 'closed') {
      this.initAudioOutput();
    }
    if (!this.outputAudioCtx || !this.gainNode) return;

    if (this.outputAudioCtx.state === 'suspended') {
      this.outputAudioCtx.resume();
    }

    try {
      const float32Samples = base64ToFloat32PCM(base64PCM);
      if (float32Samples.length === 0) return;

      // Update AI volume telemetry
      const volumeLevel = calculateRMSVolume(float32Samples);
      this.callbacks.onTelemetryUpdate({ aiVolume: volumeLevel });

      const audioBuffer = this.outputAudioCtx.createBuffer(1, float32Samples.length, 24000);
      audioBuffer.copyToChannel(float32Samples, 0);

      const source = this.outputAudioCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.gainNode);

      const currentTime = this.outputAudioCtx.currentTime;
      // Schedule gaplessly: if nextPlayTime is in the past, start slightly in the future to avoid jitter
      if (this.nextPlayTime < currentTime) {
        this.nextPlayTime = currentTime + 0.02; // 20ms lead
      }

      source.start(this.nextPlayTime);
      this.nextPlayTime += audioBuffer.duration;

      this.activeAudioSources.push(source);
      source.onended = () => {
        const index = this.activeAudioSources.indexOf(source);
        if (index > -1) {
          this.activeAudioSources.splice(index, 1);
        }
        if (this.activeAudioSources.length === 0) {
          this.callbacks.onTelemetryUpdate({ aiVolume: 0 });
        }
      };
    } catch (err) {
      console.error('Audio chunk playback failed:', err);
    }
  }

  /**
   * Stop any playing audio immediately (e.g. upon user interruption).
   */
  private handleInterruption(): void {
    this.stopPlayback();
    this.callbacks.onInterrupted();
    this.callbacks.onTelemetryUpdate({ aiVolume: 0 });
  }

  public stopPlayback(): void {
    for (const source of this.activeAudioSources) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // Source might already have ended
      }
    }
    this.activeAudioSources = [];
    if (this.outputAudioCtx) {
      this.nextPlayTime = this.outputAudioCtx.currentTime;
    }
  }

  /**
   * Send microphone audio PCM chunk (16kHz 1-channel LE base64).
   */
  public sendAudioChunk(base64PCM: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    // Send realtimeInput format matching the Gemini Live specification
    const message = {
      realtimeInput: {
        mediaChunks: [
          {
            mimeType: 'audio/pcm;rate=16000',
            data: base64PCM,
          },
        ],
      },
    };

    this.ws.send(JSON.stringify(message));
    this.audioChunksSent++;
    this.callbacks.onTelemetryUpdate({ audioChunksSent: this.audioChunksSent });
  }

  /**
   * Send screen/camera video frame (JPEG base64).
   */
  public sendVideoFrame(base64JPEG: string, width?: number, height?: number): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const message = {
      realtimeInput: {
        mediaChunks: [
          {
            mimeType: 'image/jpeg',
            data: base64JPEG,
          },
        ],
      },
    };

    const payload = JSON.stringify(message);
    this.ws.send(payload);
    this.videoFramesSent++;
    this.callbacks.onTelemetryUpdate({
      videoFramesSent: this.videoFramesSent,
      lastFrameTimestamp: Date.now(),
      ...(width && height ? { resolution: { width, height } } : {}),
    });

    this.log(
      'OUT',
      'VIDEO',
      `Screen frame sent (${width || 1280}x${height || 720} JPEG, ${(base64JPEG.length / 1024).toFixed(1)} KB)`,
      payload.length
    );
  }

  /**
   * Send textual prompt or manual question to model.
   */
  public sendTextMessage(text: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const message = {
      clientContent: {
        turns: [
          {
            role: 'user',
            parts: [{ text }],
          },
        ],
        turnComplete: true,
      },
    };

    const payload = JSON.stringify(message);
    this.ws.send(payload);
    this.log('OUT', 'TEXT', `User Question: "${text}"`, payload.length);
    this.callbacks.onTranscript(text, true);
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.gainNode) {
      this.gainNode.gain.value = this.isMuted ? 0 : this.volume;
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.gainNode) {
      this.gainNode.gain.value = muted ? 0 : this.volume;
    }
  }

  public disconnect(): void {
    this.stopPlayback();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
    if (this.outputAudioCtx && this.outputAudioCtx.state !== 'closed') {
      try {
        this.outputAudioCtx.close();
      } catch {
        // Ignore
      }
      this.outputAudioCtx = null;
    }
    this.setState('DISCONNECTED');
  }
}
