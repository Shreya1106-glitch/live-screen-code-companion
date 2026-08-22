/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type VoiceName = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr' | 'Aoede';

export type LiveConnectionState = 
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'HANDSHAKING'
  | 'CONNECTED'
  | 'STREAMING'
  | 'ERROR';

export interface LiveSessionConfig {
  model: string;
  voiceName: VoiceName;
  fps: number;
  maxResolutionWidth: number;
  maxResolutionHeight: number;
  systemInstruction: string;
  enableAudioOutput: boolean;
  enableTranscription: boolean;
  apiKey?: string; // Optional direct API key if client-direct mode is chosen
  useProxy: boolean;
}

export interface BidiSetupMessage {
  setup: {
    model: string;
    generationConfig?: {
      responseModalities?: ('AUDIO' | 'TEXT')[];
      speechConfig?: {
        voiceConfig?: {
          prebuiltVoiceConfig?: {
            voiceName: VoiceName;
          };
        };
      };
      temperature?: number;
      topP?: number;
      topK?: number;
    };
    systemInstruction?: {
      parts: Array<{ text: string }>;
    };
    tools?: Array<Record<string, unknown>>;
  };
}

export interface BidiRealtimeInputMediaChunk {
  mimeType: string;
  data: string; // base64 encoded data
}

export interface BidiRealtimeInputMessage {
  realtimeInput: {
    mediaChunks?: BidiRealtimeInputMediaChunk[];
    audio?: {
      mimeType: string;
      data: string;
    };
    video?: {
      mimeType: string;
      data: string;
    };
  };
}

export interface BidiClientContentMessage {
  clientContent: {
    turns: Array<{
      role: 'user';
      parts: Array<{ text?: string; inlineData?: BidiRealtimeInputMediaChunk }>;
    }>;
    turnComplete: boolean;
  };
}

export interface ServerContentPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

export interface BidiServerContentMessage {
  serverContent?: {
    modelTurn?: {
      parts: ServerContentPart[];
    };
    turnComplete?: boolean;
    interrupted?: boolean;
    outputTranscription?: {
      text: string;
    };
    inputTranscription?: {
      text: string;
    };
  };
  setupComplete?: Record<string, unknown>;
  toolCall?: Record<string, unknown>;
  error?: {
    code: number;
    message: string;
    status: string;
  };
}

export interface DiagnosticLog {
  id: string;
  timestamp: number;
  direction: 'IN' | 'OUT' | 'SYS' | 'ERR';
  type: 'SETUP' | 'AUDIO' | 'VIDEO' | 'TEXT' | 'INTERRUPTION' | 'ERROR' | 'INFO';
  summary: string;
  payloadSize?: number;
  details?: unknown;
}

export interface DetectedIntervention {
  id: string;
  timestamp: number;
  category: 'SYNTAX_ERROR' | 'EXCEPTION' | 'TEST_FAILURE' | 'COMPILER_WARNING' | 'SECURITY' | 'OBSERVATION';
  summary: string;
  explanation: string;
  lineNumber?: number;
  fileName?: string;
  suggestedFix?: string;
  rawTranscript?: string;
}

export interface StreamTelemetry {
  fpsSent: number;
  videoFramesSent: number;
  audioChunksSent: number;
  audioBytesReceived: number;
  micVolume: number; // 0 - 100
  aiVolume: number; // 0 - 100
  latencyMs: number;
  lastFrameTimestamp?: number;
  resolution?: { width: number; height: number };
}

export interface SampleCodeFeed {
  id: string;
  title: string;
  language: string;
  filename: string;
  errorDescription: string;
  code: string;
}
