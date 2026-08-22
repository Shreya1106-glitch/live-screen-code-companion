/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Check,
  Cpu,
  Eye,
  Key,
  Mic,
  Radio,
  RotateCcw,
  Sliders,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { LiveSessionConfig, VoiceName } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  config: LiveSessionConfig;
  onSave: (config: LiveSessionConfig) => void;
  onClose: () => void;
}

export const DEFAULT_SYSTEM_INSTRUCTION = `You are an expert, real-time AI pair programmer and debugging assistant. You are observing the user's screen stream (IDE, terminal, browser) and listening to their microphone stream via a low-latency WebSocket connection.

Core Directives:
1. Passive Monitoring: Continuously scan incoming screen frames for syntax errors, unhandled exceptions, failing test runs, compiler warnings, and stack traces.
2. Direct & Concise Intervention: Do not give long background explanations unless asked. When you spot an error, state the precise line number, root cause, and exact fix immediately.
3. Audio Responses: Keep spoken outputs natural, fast, and under 2-3 sentences. Say the fix clearly (e.g., "Line 42 has a missing semicolon after the import statement").
4. Technical Precision: Accurately read code snippets, stack traces, and terminal logs directly from image frames without hallucinating line numbers.
5. Contextual Awareness: If the user speaks, synthesize their spoken question with what is currently visible on their screen.

If no errors are present and the user hasn't asked a question, remain silent.`;

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  config,
  onSave,
  onClose,
}) => {
  const [formData, setFormData] = useState<LiveSessionConfig>({ ...config });

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
    onClose();
  };

  const handleResetDirectives = () => {
    setFormData((prev) => ({
      ...prev,
      systemInstruction: DEFAULT_SYSTEM_INSTRUCTION,
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-[#0F172A] border border-[#2D3748] rounded-lg max-w-2xl w-full shadow-2xl relative my-8 overflow-hidden">
        {/* Window Header */}
        <div className="bg-[#1A202C] px-4 py-3 border-b border-[#2D3748] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-2.5 h-2.5 rounded-full bg-[#EF4444]"></div>
            <div className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]"></div>
            <div className="w-2.5 h-2.5 rounded-full bg-[#10B981]"></div>
            <span className="text-xs font-bold text-slate-300 uppercase tracking-widest ml-2">
              Gemini Live Session Configuration
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded hover:bg-[#111827] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {/* Model & Voice Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center space-x-1.5">
                <Cpu className="w-3.5 h-3.5 text-blue-400" />
                <span>Live Multimodal Model</span>
              </label>
              <select
                id="select-model"
                value={formData.model}
                onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                className="w-full bg-[#020617] border border-[#334155] text-slate-200 text-xs rounded px-3 py-2 outline-none focus:border-blue-500 font-mono"
              >
                <option value="models/gemini-2.0-flash-exp">models/gemini-2.0-flash-exp (Recommended)</option>
                <option value="models/gemini-2.0-flash-realtime-exp">models/gemini-2.0-flash-realtime-exp</option>
                <option value="models/gemini-2.5-flash-native-audio-preview">models/gemini-2.5-flash-native-audio-preview</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center space-x-1.5">
                <Radio className="w-3.5 h-3.5 text-blue-400" />
                <span>Gemini Voice (Prebuilt TTS)</span>
              </label>
              <select
                id="select-voice"
                value={formData.voiceName}
                onChange={(e) => setFormData({ ...formData, voiceName: e.target.value as VoiceName })}
                className="w-full bg-[#020617] border border-[#334155] text-slate-200 text-xs rounded px-3 py-2 outline-none focus:border-blue-500 font-mono"
              >
                <option value="Zephyr">Zephyr (Balanced & Clear)</option>
                <option value="Puck">Puck (Crisp & Energetic)</option>
                <option value="Charon">Charon (Calm & Authoritative)</option>
                <option value="Kore">Kore (Warm & Focused)</option>
                <option value="Fenrir">Fenrir (Deep & Direct)</option>
              </select>
            </div>
          </div>

          {/* Video Sampling & Resolution Limits */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center space-x-1.5">
                <Eye className="w-3.5 h-3.5 text-emerald-400" />
                <span>Screen Sampling Frequency</span>
              </label>
              <select
                id="select-fps"
                value={formData.fps}
                onChange={(e) => setFormData({ ...formData, fps: parseFloat(e.target.value) })}
                className="w-full bg-[#020617] border border-[#334155] text-slate-200 text-xs rounded px-3 py-2 outline-none focus:border-blue-500 font-mono"
              >
                <option value="0.5">0.5 FPS (1 frame every 2s - Ultra Low Bandwidth)</option>
                <option value="1.0">1.0 FPS (Standard 1 frame/sec - Recommended)</option>
                <option value="2.0">2.0 FPS (Fast Interactive - Higher token rate)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center space-x-1.5">
                <Sliders className="w-3.5 h-3.5 text-purple-400" />
                <span>Frame Downscale Resolution</span>
              </label>
              <select
                id="select-res"
                value={`${formData.maxResolutionWidth}x${formData.maxResolutionHeight}`}
                onChange={(e) => {
                  const [w, h] = e.target.value.split('x').map(Number);
                  setFormData({ ...formData, maxResolutionWidth: w, maxResolutionHeight: h });
                }}
                className="w-full bg-[#020617] border border-[#334155] text-slate-200 text-xs rounded px-3 py-2 outline-none focus:border-blue-500 font-mono"
              >
                <option value="1280x720">1280x720 (Standard HD - High Code Legibility)</option>
                <option value="960x540">960x540 (Medium Downscale)</option>
                <option value="640x360">640x360 (Low Res Bandwidth Saver)</option>
              </select>
            </div>
          </div>

          {/* Connection Mode */}
          <div className="bg-[#111827] border border-[#334155] rounded p-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-200">WebSocket Transport Bridge</span>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {formData.useProxy
                    ? 'Server Proxy (/ws/live) — Uses secure GEMINI_API_KEY from server environment.'
                    : 'Direct Client WebSocket — Direct connection to Google endpoint.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, useProxy: !formData.useProxy })}
                className={`px-3 py-1 rounded text-xs font-mono font-bold transition-colors ${
                  formData.useProxy
                    ? 'bg-blue-900/40 text-blue-300 border border-blue-500/60'
                    : 'bg-[#1F2937] text-slate-400 border border-[#374151]'
                }`}
              >
                {formData.useProxy ? 'Proxy Active' : 'Direct API'}
              </button>
            </div>
          </div>

          {/* System Instruction Directives Editor */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-300 flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                <span>Pair Programming & Debugging Directives</span>
              </label>
              <button
                type="button"
                onClick={handleResetDirectives}
                className="text-[11px] text-slate-400 hover:text-blue-400 flex items-center space-x-1 transition-colors font-mono"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Defaults</span>
              </button>
            </div>
            <textarea
              id="textarea-system-instructions"
              rows={7}
              value={formData.systemInstruction}
              onChange={(e) => setFormData({ ...formData, systemInstruction: e.target.value })}
              className="w-full bg-[#020617] border border-[#334155] rounded p-3 text-xs text-slate-200 font-mono leading-relaxed outline-none focus:border-blue-500"
            />
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end space-x-3 pt-3 border-t border-[#2D3748]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded bg-[#1F2937] hover:bg-[#374151] text-slate-300 text-xs font-bold transition-colors border border-[#374151]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center space-x-1.5 transition-colors shadow-sm"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save Configuration</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );

};
