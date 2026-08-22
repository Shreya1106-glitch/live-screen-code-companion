/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bug,
  CheckCircle2,
  Code2,
  Cpu,
  Info,
  Mic,
  Monitor,
  Radio,
  Sparkles,
  Terminal,
  Volume2,
  Zap,
} from 'lucide-react';
import { AudioWaveformVisualizer } from './components/AudioWaveformVisualizer';
import { Header } from './components/Header';
import { InterventionFeed } from './components/InterventionFeed';
import { ScreenMonitor } from './components/ScreenMonitor';
import { DEFAULT_SYSTEM_INSTRUCTION, SettingsModal } from './components/SettingsModal';
import { WebSocketInspector } from './components/WebSocketInspector';
import { AudioStreamerService } from './services/audioStreamer';
import { LiveClient } from './services/liveClient';
import { ScreenCaptureService } from './services/screenCapture';
import {
  DetectedIntervention,
  DiagnosticLog,
  LiveConnectionState,
  LiveSessionConfig,
  SampleCodeFeed,
  StreamTelemetry,
} from './types';

export default function App() {
  // Session Configuration
  const [config, setConfig] = useState<LiveSessionConfig>({
    model: 'models/gemini-2.0-flash-exp',
    voiceName: 'Zephyr',
    fps: 1.0,
    maxResolutionWidth: 1280,
    maxResolutionHeight: 720,
    systemInstruction: DEFAULT_SYSTEM_INSTRUCTION,
    enableAudioOutput: true,
    enableTranscription: true,
    useProxy: true,
  });

  // Services References
  const liveClientRef = useRef<LiveClient | null>(null);
  const screenServiceRef = useRef<ScreenCaptureService | null>(null);
  const audioStreamerRef = useRef<AudioStreamerService | null>(null);

  // UI States
  const [connectionState, setConnectionState] = useState<LiveConnectionState>('DISCONNECTED');
  const [isScreenActive, setIsScreenActive] = useState<boolean>(false);
  const [isMicActive, setIsMicActive] = useState<boolean>(false);
  const [isMicMuted, setIsMicMuted] = useState<boolean>(false);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(0.9);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Diagnostic Logs & Interventions
  const [logs, setLogs] = useState<DiagnosticLog[]>([]);
  const [interventions, setInterventions] = useState<DetectedIntervention[]>([]);
  const [transcripts, setTranscripts] = useState<
    Array<{ id: string; text: string; isUser: boolean; timestamp: number }>
  >([]);

  // Telemetry
  const [telemetry, setTelemetry] = useState<StreamTelemetry>({
    fpsSent: 0,
    videoFramesSent: 0,
    audioChunksSent: 0,
    audioBytesReceived: 0,
    micVolume: 0,
    aiVolume: 0,
    latencyMs: 0,
  });

  // Initialize screen and audio capture services once
  useEffect(() => {
    screenServiceRef.current = new ScreenCaptureService({
      fps: config.fps,
      maxWidth: config.maxResolutionWidth,
      maxHeight: config.maxResolutionHeight,
    });

    audioStreamerRef.current = new AudioStreamerService({
      onVolumeChange: (vol) => {
        setTelemetry((prev) => ({ ...prev, micVolume: vol }));
      },
      onError: (err) => {
        setErrorMessage(`Microphone Error: ${err.message}`);
      },
      onStreamStopped: () => {
        setIsMicActive(false);
      },
    });

    return () => {
      screenServiceRef.current?.stopCapture();
      audioStreamerRef.current?.stopStreaming();
      liveClientRef.current?.disconnect();
    };
  }, []);

  // Update screen sampler settings when config changes
  useEffect(() => {
    if (screenServiceRef.current) {
      screenServiceRef.current.setFps(config.fps);
    }
  }, [config.fps]);

  /**
   * Helper to parse interventions from spoken audio or model texts
   */
  const handleDetectIntervention = useCallback((text: string) => {
    // Look for lines like "Line 42...", "Error in...", "TypeError", "Syntax error"
    const lineMatch = text.match(/(?:line|Line)\s*([0-9]+)/i);
    const lineNumber = lineMatch ? parseInt(lineMatch[1], 10) : undefined;

    let category: DetectedIntervention['category'] = 'OBSERVATION';
    const lower = text.toLowerCase();
    if (lower.includes('syntax') || lower.includes('semicolon') || lower.includes('bracket') || lower.includes('parenthesis')) {
      category = 'SYNTAX_ERROR';
    } else if (lower.includes('exception') || lower.includes('typeerror') || lower.includes('undefined') || lower.includes('null') || lower.includes('indexerror')) {
      category = 'EXCEPTION';
    } else if (lower.includes('fail') || lower.includes('test') || lower.includes('expect')) {
      category = 'TEST_FAILURE';
    } else if (lower.includes('warning') || lower.includes('deprecated') || lower.includes('unused')) {
      category = 'COMPILER_WARNING';
    } else if (lower.includes('security') || lower.includes('injection') || lower.includes('secret')) {
      category = 'SECURITY';
    }

    const newIntervention: DetectedIntervention = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: Date.now(),
      category,
      summary: text.slice(0, 90) + (text.length > 90 ? '...' : ''),
      explanation: text,
      lineNumber,
      suggestedFix: text.includes('`') ? text.split('`')[1] : undefined,
    };

    setInterventions((prev) => [newIntervention, ...prev.slice(0, 30)]);
  }, []);

  /**
   * Initialize or toggle Live Client connection
   */
  const toggleConnection = useCallback(async () => {
    if (connectionState === 'STREAMING' || connectionState === 'CONNECTED' || connectionState === 'CONNECTING') {
      liveClientRef.current?.disconnect();
      setConnectionState('DISCONNECTED');
      return;
    }

    setErrorMessage(null);

    const client = new LiveClient(config, {
      onStateChange: (state) => {
        setConnectionState(state);
      },
      onLog: (log) => {
        setLogs((prev) => [log, ...prev.slice(0, 100)]);
      },
      onTelemetryUpdate: (newTel) => {
        setTelemetry((prev) => ({ ...prev, ...newTel }));
      },
      onTranscript: (text, isUser) => {
        setTranscripts((prev) => [
          {
            id: `${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            text,
            isUser,
            timestamp: Date.now(),
          },
          ...prev.slice(0, 50),
        ]);
      },
      onInterventionDetected: (text) => {
        handleDetectIntervention(text);
      },
      onInterrupted: () => {
        setLogs((prev) => [
          {
            id: String(Date.now()),
            timestamp: Date.now(),
            direction: 'SYS',
            type: 'INTERRUPTION',
            summary: 'Audio playback stopped due to user speech interruption',
          },
          ...prev,
        ]);
      },
      onError: (err) => {
        setErrorMessage(typeof err === 'string' ? err : err.message);
      },
    });

    liveClientRef.current = client;

    // Attach client to stream services
    if (screenServiceRef.current) {
      screenServiceRef.current.setLiveClient(client);
    }
    if (audioStreamerRef.current) {
      audioStreamerRef.current.setLiveClient(client);
    }

    try {
      await client.connect();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(`Connection failed: ${msg}`);
      setConnectionState('ERROR');
    }
  }, [config, connectionState, handleDetectIntervention]);

  /**
   * Toggle Screen Sharing
   */
  const toggleScreenShare = async () => {
    if (!screenServiceRef.current) return;

    if (screenServiceRef.current.isActive()) {
      screenServiceRef.current.stopCapture();
      setIsScreenActive(false);
    } else {
      try {
        await screenServiceRef.current.startCapture();
        setIsScreenActive(true);
      } catch (err: unknown) {
        // User might have cancelled picker
        setIsScreenActive(false);
      }
    }
  };

  /**
   * Toggle Microphone Audio Capture
   */
  const toggleMic = async () => {
    if (!audioStreamerRef.current) return;

    if (audioStreamerRef.current.isActive()) {
      audioStreamerRef.current.stopStreaming();
      setIsMicActive(false);
    } else {
      try {
        await audioStreamerRef.current.startStreaming();
        setIsMicActive(true);
        setIsMicMuted(false);
      } catch (err: unknown) {
        setErrorMessage('Failed to access microphone. Please grant mic permissions.');
        setIsMicActive(false);
      }
    }
  };

  const toggleMicMute = () => {
    if (!audioStreamerRef.current) return;
    const nextMuted = !isMicMuted;
    audioStreamerRef.current.setMuted(nextMuted);
    setIsMicMuted(nextMuted);
  };

  const toggleAudioOutputMute = () => {
    const nextMuted = !isAudioMuted;
    setIsAudioMuted(nextMuted);
    liveClientRef.current?.setMuted(nextMuted);
  };

  const handleVolumeChange = (vol: number) => {
    setVolume(vol);
    liveClientRef.current?.setVolume(vol);
  };

  const handleSendSyntheticFeed = (feed: SampleCodeFeed) => {
    if (screenServiceRef.current) {
      screenServiceRef.current.sendSyntheticCodeFrame(feed.code, feed.filename, feed.language);
    }
  };

  const handleCaptureFrameNow = () => {
    if (screenServiceRef.current) {
      screenServiceRef.current.captureAndSendSingleFrame();
    }
  };

  const handleSendTextPrompt = (text: string) => {
    liveClientRef.current?.sendTextMessage(text);
  };

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      {/* Top Telemetry & Control Navigation */}
      <Header
        connectionState={connectionState}
        telemetry={telemetry}
        isScreenActive={isScreenActive}
        isMicActive={isMicActive}
        isAudioMuted={isAudioMuted}
        volume={volume}
        onToggleConnect={toggleConnection}
        onToggleScreen={toggleScreenShare}
        onToggleMic={toggleMic}
        onToggleAudioMute={toggleAudioOutputMute}
        onVolumeChange={handleVolumeChange}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* Error notification banner */}
      {errorMessage && (
        <div className="bg-rose-950/90 border-b border-rose-800 text-rose-200 px-4 py-2 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-rose-400 hover:text-rose-100 font-bold px-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Companion Studio Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column (7 cols on lg): Screen Stream Monitor & Dual Audio Waveforms */}
        <section className="lg:col-span-7 flex flex-col gap-4">
          {/* Screen Monitor */}
          {screenServiceRef.current && (
            <div className="flex-1 min-h-[420px]">
              <ScreenMonitor
                screenService={screenServiceRef.current}
                isStreaming={isScreenActive}
                isConnected={connectionState === 'STREAMING' || connectionState === 'CONNECTED'}
                onCaptureFrameNow={handleCaptureFrameNow}
                onSendSyntheticFeed={handleSendSyntheticFeed}
                onToggleScreenShare={toggleScreenShare}
              />
            </div>
          )}

          {/* Dual Channel Audio Waveform Visualizer */}
          <AudioWaveformVisualizer
            telemetry={telemetry}
            isMicActive={isMicActive}
            isMicMuted={isMicMuted}
            onToggleMic={toggleMic}
            onToggleMicMute={toggleMicMute}
          />
        </section>

        {/* Right Column (5 cols on lg): Proactive Interventions Feed & WebSocket Inspector */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          {/* AI Interventions & Spoken Transcript */}
          <div className="flex-1 min-h-[380px]">
            <InterventionFeed
              interventions={interventions}
              transcripts={transcripts}
              isConnected={connectionState === 'STREAMING' || connectionState === 'CONNECTED'}
              onSendTextPrompt={handleSendTextPrompt}
              onClearFeed={() => {
                setInterventions([]);
                setTranscripts([]);
              }}
            />
          </div>

          {/* WebSocket Frame Telemetry Inspector */}
          <div className="h-[260px]">
            <WebSocketInspector
              logs={logs}
              onClearLogs={() => setLogs([])}
            />
          </div>
        </section>
      </main>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        config={config}
        onSave={(newConf) => {
          setConfig(newConf);
          liveClientRef.current?.updateConfig(newConf);
        }}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}
