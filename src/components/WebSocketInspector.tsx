/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Filter,
  Layers,
  Terminal,
  Trash2,
} from 'lucide-react';
import { DiagnosticLog } from '../types';

interface WebSocketInspectorProps {
  logs: DiagnosticLog[];
  onClearLogs: () => void;
}

export const WebSocketInspector: React.FC<WebSocketInspectorProps> = ({ logs, onClearLogs }) => {
  const [filter, setFilter] = useState<'ALL' | 'IN' | 'OUT' | 'ERR'>('ALL');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const filteredLogs = logs.filter((log) => {
    if (filter === 'ALL') return true;
    if (filter === 'ERR') return log.direction === 'ERR';
    return log.direction === filter;
  });

  const toggleExpand = (id: string) => {
    setExpandedLogId(expandedLogId === id ? null : id);
  };

  return (
    <div id="websocket-inspector-card" className="border border-[#2D3748] bg-[#0F172A] rounded-lg overflow-hidden shadow-2xl flex flex-col h-full">
      {/* Header */}
      <div className="bg-[#1A202C] px-4 py-2 border-b border-[#2D3748] flex items-center justify-between shrink-0">
        <div className="flex items-center space-x-2">
          <Terminal className="w-3.5 h-3.5 text-blue-400" />
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">System Event & Frame Log</span>
          <span className="text-[10px] text-slate-500 font-mono">({logs.length} frames)</span>
        </div>

        {/* Filter buttons */}
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1 bg-[#111827] p-0.5 rounded border border-[#374151] text-xs">
            {(['ALL', 'OUT', 'IN', 'ERR'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors ${
                  filter === f
                    ? 'bg-blue-600 text-white font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <button
            onClick={onClearLogs}
            className="p-1 text-slate-400 hover:text-red-400 rounded hover:bg-[#1F2937] transition-colors"
            title="Clear protocol logs"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Log Feed */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1 terminal-font text-[11px] text-slate-400 bg-[#020617] max-h-[260px]">
        {filteredLogs.length === 0 ? (
          <div className="p-4 text-center text-slate-500 text-xs font-mono">
            No system protocol packets recorded for filter "{filter}".
          </div>
        ) : (
          filteredLogs.map((log) => {
            const isOut = log.direction === 'OUT';
            const isErr = log.direction === 'ERR';
            const isSys = log.direction === 'SYS';
            const isExpanded = expandedLogId === log.id;
            const timeStr = new Date(log.timestamp).toLocaleTimeString();

            let typeColor = 'text-blue-400';
            if (log.type.includes('SCREEN') || log.type.includes('VIDEO')) typeColor = 'text-purple-400';
            else if (log.type.includes('AUDIO') || log.type.includes('VOICE')) typeColor = 'text-emerald-400';
            else if (isErr || log.type.includes('ERR')) typeColor = 'text-red-400';
            else if (log.type.includes('WARN')) typeColor = 'text-yellow-400';
            else if (isSys) typeColor = 'text-slate-400';

            return (
              <div
                key={log.id}
                onClick={() => log.details && toggleExpand(log.id)}
                className={`py-0.5 px-1.5 rounded transition-colors ${
                  isErr
                    ? 'bg-red-950/20 text-red-300'
                    : isExpanded
                    ? 'bg-[#111827] text-slate-200'
                    : 'hover:bg-[#111827]/60'
                } ${log.details ? 'cursor-pointer' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-2 truncate">
                    <span className="text-slate-500">[{timeStr}]</span>
                    <span className={`font-bold ${typeColor}`}>
                      {log.type}:
                    </span>
                    <span className="truncate text-slate-300">{log.summary}</span>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0 text-[10px] text-slate-500">
                    {log.payloadSize && <span>{log.payloadSize} B</span>}
                    {log.details && (
                      isExpanded ? <ChevronDown className="w-3 h-3 text-slate-400" /> : <ChevronRight className="w-3 h-3 text-slate-500" />
                    )}
                  </div>
                </div>

                {isExpanded && log.details && (
                  <pre className="mt-1.5 p-2 bg-[#0F172A] rounded border border-[#334155] text-[10px] text-blue-300 overflow-x-auto">
                    {JSON.stringify(log.details, null, 2)}
                  </pre>
                )}
              </div>
            );
          })
        )}
        <div className="text-slate-600 font-mono pl-1 animate-pulse">_</div>
      </div>
    </div>
  );

};
