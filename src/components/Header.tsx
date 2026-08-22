/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Cpu,
  Eye,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  Sliders,
  Terminal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LiveConnectionState, StreamTelemetry } from '../types';

interface HeaderProps {
  connectionState: LiveConnectionState;
  telemetry: StreamTelemetry;
  isScreenActive: boolean;
  isMicActive: boolean;
  isAudioMuted: boolean;
  volume: number;
  onToggleConnect: () => void;
  onToggleScreen: () => void;
  onToggleMic: () => void;
  onToggleAudioMute: () => void;
  onVolumeChange: (vol: number) => void;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  connectionState,
  telemetry,
  isScreenActive,
  isMicActive,
  isAudioMuted,
  volume,
  onToggleConnect,
  onToggleScreen,
  onToggleMic,
  onToggleAudioMute,
  onVolumeChange,
  onOpenSettings,
}) => {
  const isConnected = connectionState === 'STREAMING' || connectionState === 'CONNECTED';
  const isConnecting = connectionState === 'CONNECTING' || connectionState === 'HANDSHAKING';

  return (
    <header id="app-header" className="h-14 border-b border-[#2D3748] bg-[#1A202C] px-4 md:px-6 flex items-center justify-between shrink-0 sticky top-0 z-30 shadow-md">
      <div className="max-w-7xl w-full mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Left Branding & Status */}
        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-start">
          <div className="flex items-center space-x-3">
            <div
              className={`w-3 h-3 rounded-full ${
                isConnected
                  ? 'bg-emerald-500 status-pulse shadow-[0_0_8px_rgba(16,185,129,0.7)]'
                  : isConnecting
                  ? 'bg-amber-400 animate-spin'
                  : connectionState === 'ERROR'
                  ? 'bg-red-500'
                  : 'bg-slate-600'
              }`}
            />
            <div className="flex items-center gap-2">
              <h1 className="text-xs md:text-sm font-bold tracking-widest uppercase text-slate-300">
                Gemini Multimodal Live Session
              </h1>
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-[#111827] text-blue-400 border border-[#374151]">
                Pair Companion
              </span>
            </div>
          </div>

          {/* Connection Status Indicator */}
          <div className="flex items-center space-x-2 text-xs font-mono">
            {isConnected ? (
              <span className="text-[10px] bg-emerald-950 text-emerald-300 font-bold px-2 py-0.5 rounded border border-emerald-700/50">
                STREAMING ACTIVE
              </span>
            ) : isConnecting ? (
              <span className="text-[10px] bg-amber-950 text-amber-300 font-bold px-2 py-0.5 rounded border border-amber-700/50">
                HANDSHAKING
              </span>
            ) : (
              <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded border border-[#374151]">
                STANDBY
              </span>
            )}
          </div>
        </div>

        {/* Center Live Stream Telemetry */}
        <div className="hidden lg:flex items-center space-x-5 text-xs font-medium bg-[#111827] border border-[#2D3748] px-3.5 py-1.5 rounded">
          <div className="flex items-center space-x-2">
            <span className="text-slate-500 font-mono text-[11px]">STREAM:</span>
            <span className="text-emerald-400 font-mono text-[11px]">1 FPS / 720P</span>
          </div>

          <div className="h-3 w-px bg-[#2D3748]" />

          <div className="flex items-center space-x-2">
            <span className="text-slate-500 font-mono text-[11px]">MIC:</span>
            <span className="text-blue-400 font-mono text-[11px]">16kHz PCM</span>
          </div>

          <div className="h-3 w-px bg-[#2D3748]" />

          <div className="flex items-center space-x-2">
            <span className="text-slate-500 font-mono text-[11px]">OUTPUT:</span>
            <span className="text-indigo-300 font-mono text-[11px]">24kHz DAC ({(telemetry.audioBytesReceived / 1024).toFixed(0)} KB)</span>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5 w-full md:w-auto justify-end">
          {/* Audio Output Volume */}
          <div className="flex items-center gap-2 bg-[#111827] px-2.5 py-1 rounded border border-[#374151]">
            <button
              id="btn-toggle-speaker-mute"
              onClick={onToggleAudioMute}
              title={isAudioMuted ? 'Unmute AI Voice' : 'Mute AI Voice'}
              className="text-slate-300 hover:text-white transition-colors"
            >
              {isAudioMuted || volume === 0 ? (
                <VolumeX className="w-3.5 h-3.5 text-red-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              )}
            </button>
            <input
              id="slider-speaker-volume"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={isAudioMuted ? 0 : volume}
              onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
              className="w-14 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
              title="AI Audio Volume"
            />
          </div>

          {/* Settings Trigger */}
          <button
            id="btn-open-settings"
            onClick={onOpenSettings}
            className="p-1.5 rounded bg-[#111827] hover:bg-[#1F2937] border border-[#374151] text-slate-300 hover:text-white transition-colors"
            title="Session & Model Settings"
          >
            <Sliders className="w-3.5 h-3.5" />
          </button>

          {/* Master Connect Button */}
          <button
            id="btn-master-connect"
            onClick={onToggleConnect}
            className={`px-3 py-1 rounded text-xs font-bold uppercase tracking-wider transition-all shadow-sm flex items-center gap-1.5 ${
              isConnected
                ? 'bg-red-900/30 border border-red-500/50 text-red-400 hover:bg-red-900/50'
                : isConnecting
                ? 'bg-amber-900/40 border border-amber-500/50 text-amber-300 cursor-wait'
                : 'bg-blue-600 hover:bg-blue-500 border border-blue-500 text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>{isConnected ? 'TERMINATE' : isConnecting ? 'CONNECTING...' : 'ACTIVE SESSION'}</span>
          </button>
        </div>
      </div>
    </header>
  );

};
