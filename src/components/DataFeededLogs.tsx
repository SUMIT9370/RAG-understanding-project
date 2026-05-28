import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LogEntry, LogType } from '../types.js';
import { Terminal, Scroll, ChevronDown, ChevronUp, FileCode, Cpu, Database, Search, Activity } from 'lucide-react';

interface DataFeededLogsProps {
  logs: LogEntry[];
}

export default function DataFeededLogs({ logs }: DataFeededLogsProps) {
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const getLogBadge = (type: LogType) => {
    switch (type) {
      case 'mcp_parse':
        return (
          <span className="bg-sky-500/10 text-sky-400 border border-sky-500/20 px-1.5 py-1 rounded text-[8px] font-mono font-bold leading-none uppercase tracking-wider flex items-center gap-1">
            <FileCode className="w-2.5 h-2.5 text-sky-400" /> mcp-parser
          </span>
        );
      case 'vector_embedding':
        return (
          <span className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-1.5 py-1 rounded text-[8px] font-mono font-bold leading-none uppercase tracking-wider flex items-center gap-1">
            <Cpu className="w-2.5 h-2.5 text-indigo-400" /> vector-embed
          </span>
        );
      case 'vector_index':
        return (
          <span className="bg-purple-500/10 text-purple-400 border border-purple-500/20 px-1.5 py-1 rounded text-[8px] font-mono font-bold leading-none uppercase tracking-wider flex items-center gap-1">
            <Database className="w-2.5 h-2.5 text-purple-400" /> db-indexed
          </span>
        );
      case 'rag_retrieve':
        return (
          <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-1 rounded text-[8px] font-mono font-bold leading-none uppercase tracking-wider flex items-center gap-1">
            <Search className="w-2.5 h-2.5 text-emerald-400" /> rag-retrieved
          </span>
        );
      default:
        return (
          <span className="bg-slate-800/60 text-slate-400 border border-slate-700/60 px-1.5 py-1 rounded text-[8px] font-mono font-bold leading-none uppercase tracking-wider flex items-center gap-1">
            <Activity className="w-2.5 h-2.5 text-slate-400" /> system
          </span>
        );
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedLogId(prev => (prev === id ? null : id));
  };

  return (
    <div id="logs-panel" className="bg-[#070c18]/90 backdrop-blur-xl border border-slate-900/80 rounded-2xl p-5 flex flex-col h-full text-slate-100 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] overflow-hidden relative z-10">
      
      {/* Background corner lighting indicator */}
      <div className="absolute -right-16 -top-16 w-36 h-36 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex items-center gap-2 mb-4 shrink-0 z-10">
        <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20">
          <Terminal className="w-4 h-4" />
        </div>
        <div>
          <h2 className="font-display font-semibold tracking-tight text-white text-xs leading-none uppercase">RAG Activity Trail</h2>
          <span className="text-[9px] font-mono text-cyan-400 font-semibold tracking-wide block mt-1">REAL-TIME VECTOR AUDITING</span>
        </div>
      </div>

      {/* Logs View Box */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-0 z-10">
        <AnimatePresence initial={false}>
          {logs.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full flex flex-col items-center justify-center text-center text-slate-600 py-12"
            >
              <Scroll className="w-8 h-8 text-slate-800 mb-2 animate-pulse" />
              <p className="text-xs font-semibold text-slate-500">No telemetry log lines yet</p>
              <p className="text-[9px] text-slate-600 mt-0.5">Telemetry streams automatically upon upload or query.</p>
            </motion.div>
          ) : (
            logs.map((log) => {
              const isExpanded = expandedLogId === log.id;
              return (
                <motion.div
                  key={log.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 30 }}
                  className="bg-slate-950/60 border border-slate-900/60 rounded-xl overflow-hidden transition-all duration-300 hover:border-slate-800 hover:bg-slate-950/90 hover:shadow-lg"
                  id={`log-item-${log.id}`}
                >
                  {/* Header Row */}
                  <div
                    onClick={() => toggleExpand(log.id)}
                    className="p-2.5 flex items-center justify-between cursor-pointer text-[10px] gap-2 select-none"
                  >
                    <div className="flex items-center gap-2 overflow-hidden flex-1">
                      {getLogBadge(log.type)}
                      <span className="font-mono text-slate-200 line-clamp-1 text-[9.5px] font-semibold">{log.message}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-500 shrink-0">
                      <span className="font-mono text-[8.5px] bg-[#0c1222] px-1.5 py-0.5 rounded border border-slate-800 text-teal-400">
                        {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
                    </div>
                  </div>

                  {/* Collapsible Details */}
                  <AnimatePresence initial={false}>
                    {isExpanded && log.details && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="bg-[#030509] p-3 border-t border-slate-900 text-[9.5px] text-slate-400 font-mono space-y-1"
                      >
                        <div className="text-[8.5px] uppercase font-bold text-slate-500 tracking-wider">Payload diagnostic:</div>
                        <p className="whitespace-pre-wrap leading-relaxed text-teal-400/90 font-mono text-left bg-[#05080e] p-2.5 rounded-lg border border-slate-900/40 select-text">
                          {log.details}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })
          )}
        </AnimatePresence>
      </div>

      <div className="mt-2.5 bg-slate-950/80 p-2.5 rounded-xl text-center border border-slate-900/80 flex items-center justify-between text-[8px] font-mono text-slate-500 shrink-0 z-10">
        <span className="flex items-center gap-1.5 text-emerald-400 font-semibold tracking-wider">
          <ChevronDown className="w-2.5 h-2.5 text-emerald-400 animate-bounce" /> STREAMING STATUS
        </span>
        <span className="text-slate-400 font-semibold">ACTIVE LISTENER</span>
      </div>
    </div>
  );
}
