/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  AlertTriangle,
  Bug,
  Check,
  Code,
  Copy,
  MessageSquare,
  Send,
  Sparkles,
  Terminal,
  Trash2,
  User,
  Zap,
} from 'lucide-react';
import { DetectedIntervention } from '../types';

interface InterventionFeedProps {
  interventions: DetectedIntervention[];
  transcripts: Array<{ id: string; text: string; isUser: boolean; timestamp: number }>;
  isConnected: boolean;
  onSendTextPrompt: (text: string) => void;
  onClearFeed: () => void;
}

export const InterventionFeed: React.FC<InterventionFeedProps> = ({
  interventions,
  transcripts,
  isConnected,
  onSendTextPrompt,
  onClearFeed,
}) => {
  const [inputText, setInputText] = useState('');
  const [activeTab, setActiveTab] = useState<'INTERVENTIONS' | 'TRANSCRIPT'>('INTERVENTIONS');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !isConnected) return;
    onSendTextPrompt(inputText.trim());
    setInputText('');
  };

  const handleCopyFix = (id: string, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div id="intervention-feed-card" className="bg-[#0F172A] border border-[#2D3748] rounded-lg overflow-hidden shadow-2xl flex flex-col h-full">
      {/* Feed Header */}
      <div className="bg-[#1A202C] px-4 py-2.5 border-b border-[#2D3748] flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Bug className="w-4 h-4 text-blue-400" />
          <h2 className="text-xs font-bold text-slate-300 uppercase tracking-widest">AI Interventions & Insights</h2>
          {interventions.length > 0 && (
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-900/60 text-blue-300 border border-blue-700">
              {interventions.length}
            </span>
          )}
        </div>

        {/* Tab buttons */}
        <div className="flex items-center space-x-1 bg-[#111827] p-0.5 rounded border border-[#374151]">
          <button
            onClick={() => setActiveTab('INTERVENTIONS')}
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
              activeTab === 'INTERVENTIONS'
                ? 'bg-blue-600 text-white font-bold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Interventions
          </button>
          <button
            onClick={() => setActiveTab('TRANSCRIPT')}
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
              activeTab === 'TRANSCRIPT'
                ? 'bg-blue-600 text-white font-bold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Voice Transcript
          </button>
          <button
            onClick={onClearFeed}
            className="p-1 text-slate-400 hover:text-red-400 ml-1 rounded hover:bg-[#1F2937] transition-colors"
            title="Clear list"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-[240px] max-h-[380px] bg-[#020617] relative grid-bg">
        {activeTab === 'INTERVENTIONS' ? (
          interventions.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
              <Sparkles className="w-8 h-8 text-blue-500/60 mb-2 status-pulse" />
              <p className="text-xs font-bold text-slate-300 uppercase tracking-wider">Passive Code Inspection Active</p>
              <p className="text-[11px] text-slate-400 mt-1 max-w-xs leading-relaxed">
                Gemini will automatically intervene with spoken audio and exact line fixes upon detecting syntax errors, exceptions, or failing tests.
              </p>
            </div>
          ) : (
            interventions.map((item) => (
              <div
                key={item.id}
                className="bg-slate-900 border-2 border-blue-500 p-4 rounded-xl shadow-[0_0_30px_rgba(59,130,246,0.25)] relative transition-all"
              >
                <div className="flex items-start space-x-3">
                  <div className="p-2 bg-blue-500 rounded-lg shrink-0 text-white shadow-md">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center space-x-2">
                        <h3 className="text-blue-400 font-bold text-xs uppercase tracking-wider">
                          AI Intervention Active
                        </h3>
                        {item.lineNumber && (
                          <span className="text-[10px] font-mono bg-yellow-400/20 text-yellow-300 border border-yellow-500/40 px-1.5 py-0.2 rounded font-bold">
                            Line {item.lineNumber}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-slate-500">
                        {new Date(item.timestamp).toLocaleTimeString()}
                      </span>
                    </div>

                    <p className="text-slate-100 text-xs md:text-sm leading-snug mb-2 font-sans">
                      {item.explanation}
                    </p>

                    {item.suggestedFix && (
                      <div className="mt-2 bg-[#020617] border border-[#334155] rounded-md p-2 relative font-mono text-[11px] text-emerald-300">
                        <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1 border-b border-[#1E293B] pb-1">
                          <span className="font-bold text-slate-400">PROPOSED FIX</span>
                          <button
                            onClick={() => handleCopyFix(item.id, item.suggestedFix!)}
                            className="flex items-center space-x-1 text-slate-400 hover:text-emerald-400 transition-colors"
                          >
                            {copiedId === item.id ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedId === item.id ? 'Copied' : 'Copy Code'}</span>
                          </button>
                        </div>
                        <pre className="overflow-x-auto whitespace-pre-wrap">{item.suggestedFix}</pre>
                      </div>
                    )}

                    {/* Voice Output Equalizer Tag */}
                    <div className="mt-2.5 flex items-center space-x-2">
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Voice output:</span>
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
            ))
          )
        ) : transcripts.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
            <MessageSquare className="w-8 h-8 text-slate-600 mb-2" />
            <p className="text-xs font-bold text-slate-300 uppercase tracking-wider">No Spoken Transcripts Recorded</p>
            <p className="text-[11px] text-slate-400 mt-1 max-w-xs leading-relaxed">
              Real-time conversational voice responses from Gemini Live and user microphone queries stream here.
            </p>
          </div>
        ) : (
          transcripts.map((t) => (
            <div
              key={t.id}
              className={`p-2.5 rounded text-xs leading-relaxed border ${
                t.isUser
                  ? 'bg-blue-950/30 border-blue-800/40 text-blue-200 ml-4'
                  : 'bg-[#0F172A] border-[#334155] text-slate-200 mr-4 shadow-lg'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1 text-[10px] font-mono text-slate-400">
                <span className="flex items-center space-x-1 font-bold">
                  {t.isUser ? <User className="w-3 h-3 text-blue-400" /> : <Terminal className="w-3 h-3 text-emerald-400" />}
                  <span>{t.isUser ? 'User Voice Query' : 'Gemini Companion (Spoken)'}</span>
                </span>
                <span>{new Date(t.timestamp).toLocaleTimeString()}</span>
              </div>
              <p>{t.text}</p>
            </div>
          ))
        )}
      </div>

      {/* Manual Prompt Input */}
      <form onSubmit={handleSubmit} className="bg-[#0F172A] p-2.5 border-t border-[#2D3748] flex items-center space-x-2">
        <input
          id="input-prompt-text"
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={
            isConnected
              ? 'Ask question about screen (e.g. "What caused the error on line 42?")...'
              : 'Connect live session to query screen...'
          }
          disabled={!isConnected}
          className="flex-1 bg-[#111827] border border-[#374151] rounded px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 font-mono disabled:opacity-50"
        />
        <button
          id="btn-send-text-prompt"
          type="submit"
          disabled={!inputText.trim() || !isConnected}
          className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm flex items-center space-x-1"
          title="Send query"
        >
          <Send className="w-3 h-3" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );

};
