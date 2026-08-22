/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Mic, MicOff, Radio, Volume2, Waves } from 'lucide-react';
import { StreamTelemetry } from '../types';

interface AudioWaveformVisualizerProps {
  telemetry: StreamTelemetry;
  isMicActive: boolean;
  isMicMuted: boolean;
  onToggleMic: () => void;
  onToggleMicMute: () => void;
}

export const AudioWaveformVisualizer: React.FC<AudioWaveformVisualizerProps> = ({
  telemetry,
  isMicActive,
  isMicMuted,
  onToggleMic,
  onToggleMicMute,
}) => {
  // Generate visual equalizer bars for microphone and AI output
  const micVolume = isMicMuted ? 0 : telemetry.micVolume || 0;
  const aiVolume = telemetry.aiVolume || 0;

  // 12 bars for Mic
  const micBars = Array.from({ length: 12 }, (_, i) => {
    const factor = Math.sin((i / 11) * Math.PI) * 0.8 + 0.2;
    const heightPercent = Math.min(100, Math.max(8, (micVolume * factor * 1.4)));
    return heightPercent;
  });

  // 12 bars for AI Output
  const aiBars = Array.from({ length: 12 }, (_, i) => {
    const factor = Math.sin((i / 11) * Math.PI) * 0.8 + 0.2;
    const heightPercent = Math.min(100, Math.max(8, (aiVolume * factor * 1.4)));
    return heightPercent;
  });

  return (
    <div id="audio-waveform-card" className="bg-[#0F172A] border border-[#2D3748] rounded-lg p-4 shadow-xl flex flex-col justify-between">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-2">
          <Waves className="w-4 h-4 text-blue-400" />
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Input & Audio Telemetry</h3>
        </div>
        <div className="flex items-center space-x-2">
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#111827] text-blue-400 border border-[#374151]">
            16kHz PCM In • 24kHz DAC Out
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 my-1">
        {/* User Microphone Input Channel */}
        <div className="bg-[#111827] border border-[#334155] rounded p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs mb-2">
            <div className="flex items-center space-x-2 font-mono text-slate-300 text-xs">
              <Mic className={`w-3.5 h-3.5 ${isMicActive && !isMicMuted ? 'text-blue-400' : 'text-slate-500'}`} />
              <span>Mic Gain Stream</span>
            </div>
            <span className="text-[10px] font-mono text-blue-400">
              {isMicActive ? (isMicMuted ? 'MUTED' : `-${Math.max(6, 40 - Math.round(micVolume * 0.4))}dB`) : 'OFFLINE'}
            </span>
          </div>

          {/* Equalizer Visualizer Bars */}
          <div className="h-8 flex items-end justify-center gap-1 bg-[#020617] rounded px-2 py-1 border border-[#1E293B]">
            {micBars.map((height, idx) => (
              <div
                key={`mic-bar-${idx}`}
                className="w-1.5 rounded-t transition-all duration-75"
                style={{
                  height: `${height}%`,
                  backgroundColor: isMicActive && !isMicMuted && micVolume > 5 ? '#3b82f6' : '#1e293b',
                }}
              />
            ))}
          </div>

          {/* Mic Action Bar */}
          <div className="flex items-center justify-between mt-3">
            <button
              id="btn-toggle-mic"
              onClick={onToggleMic}
              className={`px-2.5 py-1 rounded text-xs font-bold transition-colors flex items-center space-x-1.5 ${
                isMicActive
                  ? 'bg-red-900/30 border border-red-500/50 text-red-400 hover:bg-red-900/50'
                  : 'bg-[#1F2937] hover:bg-[#374151] text-slate-200 border border-[#374151]'
              }`}
            >
              <Mic className="w-3 h-3" />
              <span>{isMicActive ? 'Stop Mic' : 'Open Mic Stream'}</span>
            </button>

            {isMicActive && (
              <button
                id="btn-toggle-mic-mute"
                onClick={onToggleMicMute}
                className="p-1 rounded bg-[#1F2937] hover:bg-[#374151] border border-[#374151] text-slate-300"
                title={isMicMuted ? 'Unmute microphone' : 'Mute microphone'}
              >
                {isMicMuted ? <MicOff className="w-3.5 h-3.5 text-red-400" /> : <Mic className="w-3.5 h-3.5 text-blue-400" />}
              </button>
            )}
          </div>
        </div>

        {/* Gemini AI Voice Output Channel */}
        <div className="bg-[#111827] border border-[#334155] rounded p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs mb-2">
            <div className="flex items-center space-x-2 font-mono text-slate-300 text-xs">
              <Radio className={`w-3.5 h-3.5 ${aiVolume > 5 ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
              <span>Gemini Voice Synthesis</span>
            </div>
            <span className="text-[10px] font-mono text-emerald-400">
              {aiVolume > 5 ? 'SYNTHESIZING' : 'LISTENING'}
            </span>
          </div>

          {/* AI Audio Bars */}
          <div className="h-8 flex items-end justify-center gap-1 bg-[#020617] rounded px-2 py-1 border border-[#1E293B]">
            {aiBars.map((height, idx) => (
              <div
                key={`ai-bar-${idx}`}
                className="w-1.5 rounded-t transition-all duration-75"
                style={{
                  height: `${height}%`,
                  backgroundColor: aiVolume > 5 ? '#10b981' : '#1e293b',
                }}
              />
            ))}
          </div>

          <div className="flex items-center justify-between mt-3 text-[10px] text-slate-400 font-mono">
            <span className="text-slate-500">DAC: 24kHz PCM</span>
            <div className="flex items-center space-x-1.5">
              <span className="text-slate-500">VOICE:</span>
              <div className="flex space-x-0.5 items-end h-2.5">
                <div className="w-0.5 h-full bg-blue-400"></div>
                <div className="w-0.5 h-1/2 bg-blue-400"></div>
                <div className="w-0.5 h-2/3 bg-blue-400"></div>
                <div className="w-0.5 h-full bg-blue-400"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

};
