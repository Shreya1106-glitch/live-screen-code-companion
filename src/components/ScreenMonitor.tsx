/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Layers,
  Monitor,
  MonitorOff,
  Play,
  RefreshCw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { SAMPLE_CODE_FEEDS } from '../data/sampleCodeFeeds';
import { FrameSampleMeta, ScreenCaptureService } from '../services/screenCapture';
import { SampleCodeFeed } from '../types';

interface ScreenMonitorProps {
  screenService: ScreenCaptureService;
  isStreaming: boolean;
  isConnected: boolean;
  onCaptureFrameNow: () => void;
  onSendSyntheticFeed: (feed: SampleCodeFeed) => void;
  onToggleScreenShare: () => void;
}

export const ScreenMonitor: React.FC<ScreenMonitorProps> = ({
  screenService,
  isStreaming,
  isConnected,
  onCaptureFrameNow,
  onSendSyntheticFeed,
  onToggleScreenShare,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [lastFrame, setLastFrame] = useState<FrameSampleMeta | null>(null);
  const [selectedFeedId, setSelectedFeedId] = useState<string>(SAMPLE_CODE_FEEDS[0].id);
  const [isSimulatingFeed, setIsSimulatingFeed] = useState<boolean>(false);
  const [simTimer, setSimTimer] = useState<number | null>(null);
  const [pulseActive, setPulseActive] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const activeFeed = SAMPLE_CODE_FEEDS.find((f) => f.id === selectedFeedId) || SAMPLE_CODE_FEEDS[0];

  useEffect(() => {
    screenService.setCallbacks({
      onFrameSampled: (meta) => {
        setLastFrame(meta);
        setPulseActive(true);
        setTimeout(() => setPulseActive(false), 200);
      },
    });
  }, [screenService]);

  // Handle stream assignment to preview video element
  useEffect(() => {
    const stream = screenService.getMediaStream();
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [isStreaming, screenService]);

  // Handle synthetic continuous simulator if toggled
  const toggleAutoSimulate = () => {
    if (isSimulatingFeed) {
      if (simTimer !== null) clearInterval(simTimer);
      setSimTimer(null);
      setIsSimulatingFeed(false);
    } else {
      setIsSimulatingFeed(true);
      onSendSyntheticFeed(activeFeed);
      const timer = window.setInterval(() => {
        onSendSyntheticFeed(activeFeed);
      }, 1000);
      setSimTimer(timer);
    }
  };

  useEffect(() => {
    return () => {
      if (simTimer !== null) clearInterval(simTimer);
    };
  }, [simTimer]);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(activeFeed.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div id="screen-monitor-card" className="border border-[#334155] rounded-lg overflow-hidden bg-[#0F172A] flex flex-col shadow-2xl h-full">
      {/* Top Window Bar */}
      <div className="h-8 bg-[#1E293B] border-b border-[#334155] flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center space-x-2">
          <div className="w-2.5 h-2.5 rounded-full bg-red-500"></div>
          <div className="w-2.5 h-2.5 rounded-full bg-yellow-500"></div>
          <div className="w-2.5 h-2.5 rounded-full bg-green-500"></div>
          <span className="text-[10px] text-slate-400 ml-4 font-mono">
            Visual Stream: VS Code - {activeFeed.filename}
          </span>
        </div>

        {/* 1 FPS Pulse Strobe */}
        <div className="flex items-center space-x-2 text-xs font-mono">
          <span className="text-slate-500 text-[10px] uppercase tracking-wider">FRAME STROBE:</span>
          <div
            className={`w-2 h-2 rounded-full transition-all duration-150 ${
              pulseActive
                ? 'bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.9)] scale-125'
                : isStreaming
                ? 'bg-emerald-500'
                : 'bg-slate-700'
            }`}
            title="1 FPS video frame sampler pulse"
          />
          <span className="text-[10px] text-emerald-400 font-mono">1.0 FPS</span>
        </div>
      </div>

      {/* Screen Display Area */}
      <div className="relative bg-[#011627] flex-1 min-h-[300px] flex items-center justify-center overflow-hidden grid-bg">
        {isStreaming && screenService.getMediaStream() ? (
          <div className="relative w-full h-full flex items-center justify-center bg-black/60">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="max-h-full max-w-full object-contain"
            />
            {/* Live frame overlay stats */}
            <div className="absolute bottom-3 left-3 bg-[#0F172A]/90 backdrop-blur-sm border border-[#334155] rounded px-2.5 py-1 text-[10px] font-mono text-blue-400 flex items-center space-x-2 shadow-lg">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-ping" />
              <span>
                LIVE CAPTURE • {lastFrame?.width || 1280}x{lastFrame?.height || 720} JPEG (
                {((lastFrame?.sizeBytes || 0) / 1024).toFixed(1)} KB)
              </span>
            </div>
          </div>
        ) : lastFrame?.dataUrl ? (
          /* Preview captured / synthetic frame */
          <div className="relative w-full h-full flex items-center justify-center p-3 bg-black/40">
            <img
              src={lastFrame.dataUrl}
              alt="Sampled Screen Frame"
              className="max-h-full max-w-full object-contain rounded border border-[#334155] shadow-2xl"
            />
            <div className="absolute top-3 left-3 bg-[#0F172A]/90 border border-[#334155] px-2.5 py-1 rounded text-[10px] font-mono text-slate-300">
              FRAME BUFFER • {lastFrame.width}x{lastFrame.height}
            </div>
          </div>
        ) : (
          /* IDE Code Viewer Display when idle */
          <div className="w-full h-full p-4 font-mono text-xs md:text-sm leading-relaxed overflow-auto text-slate-300 flex flex-col justify-between">
            <div className="space-y-1">
              <div className="text-[10px] text-slate-500 uppercase tracking-widest font-sans mb-2 flex items-center justify-between">
                <span>IDE Code Buffer ({activeFeed.filename})</span>
                <span className="text-yellow-400 font-mono text-[10px]">{activeFeed.errorDescription}</span>
              </div>
              {activeFeed.code.split('\n').map((line, idx) => {
                const lineNum = idx + 1;
                const isTargetError = activeFeed.code.includes('fail') || (activeFeed.id === 'bug-1' && lineNum === 9) || (activeFeed.id === 'bug-2' && lineNum === 10);
                return (
                  <div
                    key={idx}
                    className={`flex items-start ${
                      isTargetError && line.includes('null') || line.includes('undefined') || line.includes('await')
                        ? 'bg-red-500/20 text-red-200 ring-1 ring-red-500/80 px-1 rounded'
                        : 'text-slate-400'
                    }`}
                  >
                    <span className="text-slate-600 select-none w-8 shrink-0 text-right pr-3">{lineNum} |</span>
                    <span className="whitespace-pre">{line}</span>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-[#334155] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400 font-sans">
                Ready to stream code frames or your live IDE screen to Gemini.
              </span>
              <div className="flex items-center space-x-2">
                <button
                  id="btn-start-screen-share"
                  onClick={onToggleScreenShare}
                  className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-white text-xs font-bold transition-colors"
                >
                  Share Screen
                </button>
                <button
                  id="btn-try-test-feed"
                  onClick={() => onSendSyntheticFeed(activeFeed)}
                  className="px-3 py-1 bg-[#1F2937] hover:bg-[#374151] border border-[#374151] rounded text-slate-200 text-xs font-medium transition-colors"
                >
                  Send As Visual Frame
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Screen Control Bar */}
      <div className="bg-[#0F172A] border-t border-[#334155] p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <button
            id="btn-toggle-screen"
            onClick={onToggleScreenShare}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-colors flex items-center space-x-1.5 ${
              isStreaming
                ? 'bg-red-900/30 border border-red-500/50 text-red-400 hover:bg-red-900/50'
                : 'bg-[#1F2937] hover:bg-[#374151] text-slate-200 border border-[#374151]'
            }`}
          >
            {isStreaming ? (
              <>
                <MonitorOff className="w-3.5 h-3.5 text-red-400" />
                <span>Stop Screen Capture</span>
              </>
            ) : (
              <>
                <Monitor className="w-3.5 h-3.5 text-blue-400" />
                <span>Start Screen Capture</span>
              </>
            )}
          </button>

          <button
            id="btn-snapshot-frame"
            onClick={onCaptureFrameNow}
            disabled={!isConnected}
            className="px-2.5 py-1.5 rounded bg-[#1F2937] hover:bg-[#374151] border border-[#374151] text-slate-300 hover:text-white text-xs font-medium flex items-center space-x-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title="Immediately sample & send current frame"
          >
            <Camera className="w-3.5 h-3.5 text-slate-400" />
            <span>Force Frame Sample</span>
          </button>
        </div>

        {/* Quick Simulator Feed Picker */}
        <div className="flex items-center space-x-2">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Test Bug:</span>
          <select
            id="select-sample-feed"
            value={selectedFeedId}
            onChange={(e) => setSelectedFeedId(e.target.value)}
            className="bg-[#1F2937] border border-[#374151] text-slate-200 text-xs rounded px-2.5 py-1 outline-none focus:border-blue-500 font-mono"
          >
            {SAMPLE_CODE_FEEDS.map((feed) => (
              <option key={feed.id} value={feed.id}>
                {feed.title}
              </option>
            ))}
          </select>

          <button
            id="btn-send-sample-frame"
            onClick={() => onSendSyntheticFeed(activeFeed)}
            disabled={!isConnected}
            className="px-2.5 py-1 rounded bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/50 text-blue-300 text-xs font-medium flex items-center space-x-1 disabled:opacity-40 transition-colors"
            title="Render this buggy code as a 1280x720 JPEG frame to test the AI's instant intervention"
          >
            <Zap className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Send Test Frame</span>
          </button>

          <button
            id="btn-auto-simulate-feed"
            onClick={toggleAutoSimulate}
            disabled={!isConnected}
            className={`px-2.5 py-1 rounded border text-xs font-medium flex items-center space-x-1 disabled:opacity-40 transition-colors ${
              isSimulatingFeed
                ? 'bg-amber-900/40 border-amber-500/50 text-amber-300'
                : 'bg-[#1F2937] border-[#374151] text-slate-300 hover:bg-[#374151]'
            }`}
            title="Stream synthetic frame every 1s"
          >
            <Play className={`w-3.5 h-3.5 ${isSimulatingFeed ? 'animate-pulse text-amber-400' : ''}`} />
            <span className="hidden sm:inline">{isSimulatingFeed ? 'Simulating (1s)' : 'Loop Sim'}</span>
          </button>
        </div>
      </div>

      {/* Selected Test Sample Preview Accordion */}
      <div className="bg-[#111827] border-t border-[#334155] px-4 py-2 text-xs flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Layers className="w-3.5 h-3.5 text-blue-400" />
          <span className="font-mono text-slate-300 text-[11px]">{activeFeed.filename}</span>
          <span className="text-slate-500 text-[10px]">({activeFeed.language})</span>
        </div>
        <button
          onClick={handleCopyCode}
          className="flex items-center space-x-1 text-[11px] text-slate-400 hover:text-slate-200 transition-colors"
        >
          {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copiedCode ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
    </div>
  );

};
