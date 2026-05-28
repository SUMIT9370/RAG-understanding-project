import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChatMessage, ChunkData } from '../types.js';
import { Send, Bot, User, Sparkles, FileText } from 'lucide-react';

// A high-fidelity inline style parser for bold and monospace formatting
function parseInlineStyles(text: string): React.ReactNode[] {
  const regex = /(\*\*.*?\*\*|`.*?`|\*.*?\*)/g;
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-white tracking-wide">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="bg-[#0c1223] text-teal-400 font-mono text-[10px] px-1.5 py-0.5 rounded border border-teal-500/10 font-semibold select-text mx-0.5">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <span key={idx} className="italic text-slate-300">
          {part.slice(1, -1)}
        </span>
      );
    }
    return part;
  });
}

// Complete Block-to-React node encoder for gorgeous layout responses
function StructuredMarkdown({ text }: { text: string }) {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let currentListItems: { type: 'ul' | 'ol'; text: string; num?: string }[] = [];

  const flushList = (key: string) => {
    if (currentListItems.length === 0) return null;
    
    const items = currentListItems.map((item, idx) => (
      <li key={idx} className="flex gap-2 text-[10.5px] items-start text-slate-300 leading-relaxed my-0.5">
        {item.type === 'ul' ? (
          <span className="text-teal-400 font-black shrink-0 select-none mt-1 text-[11px]">•</span>
        ) : (
          <span className="font-mono text-indigo-400 font-bold shrink-0 text-[10px] w-4 text-right select-none">{item.num}.</span>
        )}
        <div className="flex-1 text-left">{parseInlineStyles(item.text)}</div>
      </li>
    ));
    
    currentListItems = [];
    
    return (
      <ul key={key} className="space-y-1.5 my-3 pl-1 text-left list-none border-l border-slate-900/40 pl-3">
        {items}
      </ul>
    );
  };

  const parseLine = (line: string, index: number) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('### ')) {
      return (
        <h3 key={index} className="text-xs font-extrabold text-teal-300 font-mono mt-4 mb-2 first:mt-0 uppercase tracking-wider border-b border-slate-900/40 pb-1.5 flex items-center gap-2">
          <span className="w-1.5 h-1.5 bg-teal-400 rounded-sm inline-block"></span>
          {parseInlineStyles(trimmed.slice(4))}
        </h3>
      );
    }
    if (trimmed.startsWith('#### ')) {
      return (
        <h4 key={index} className="text-[10.5px] font-extrabold text-indigo-300 font-mono mt-3 mb-1.5 first:mt-0 uppercase tracking-widest pl-1.5 border-l-2 border-indigo-500/40">
          {parseInlineStyles(trimmed.slice(5))}
        </h4>
      );
    }
    if (trimmed.startsWith('## ')) {
      return (
        <h2 key={index} className="text-sm font-black text-sky-200 font-display mt-5 mb-2.5 first:mt-0 border-l border-teal-400 pl-2.5">
          {parseInlineStyles(trimmed.slice(3))}
        </h2>
      );
    }
    if (trimmed.startsWith('# ')) {
      return (
        <h1 key={index} className="text-sm font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-indigo-400 font-display mt-6 mb-3 first:mt-0">
          {parseInlineStyles(trimmed.slice(2))}
        </h1>
      );
    }
    
    if (trimmed === '---') {
      return <hr key={index} className="border-0 h-[1px] bg-gradient-to-r from-teal-850/10 via-slate-800/80 to-indigo-850/10 my-4" />;
    }

    if (trimmed.startsWith('> ') || (trimmed.startsWith('*(') && trimmed.endsWith(')*'))) {
      const cleanQuote = trimmed.startsWith('> ') ? trimmed.slice(2) : trimmed.slice(2, -2);
      return (
        <div key={index} className="bg-[#0b1325]/50 border-l-2 border-indigo-500/70 p-3 rounded-r-xl my-3 text-[10px] text-slate-300 leading-relaxed italic border border-[#10192e]">
          {parseInlineStyles(cleanQuote)}
        </div>
      );
    }

    return (
      <p key={index} className="leading-relaxed mb-2 text-slate-300 text-[10.5px] font-sans text-left">
        {parseInlineStyles(line)}
      </p>
    );
  };

  let codeBlockLines: string[] = [];
  let isInCodeBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    if (line.trim().startsWith('```')) {
      if (isInCodeBlock) {
        const fullCode = codeBlockLines.join('\n');
        elements.push(
          <div key={`code-${i}`} className="my-3.5 rounded-xl overflow-hidden border border-slate-900 bg-[#03060c] shadow-lg">
            <div className="bg-[#050912] px-3 py-1.5 border-b border-slate-900/60 flex justify-between items-center text-[8px] font-mono tracking-widest text-slate-500 uppercase select-none">
              <span>Grounding Context Snippet</span>
              <span className="text-teal-400 bg-teal-500/5 px-1 py-0.5 rounded border border-teal-500/10">TEXTBLOCK</span>
            </div>
            <pre className="p-3 text-[9.5px] font-mono text-teal-400/90 overflow-x-auto whitespace-pre text-left select-all leading-relaxed">
              {fullCode}
            </pre>
          </div>
        );
        codeBlockLines = [];
        isInCodeBlock = false;
      } else {
        if (currentListItems.length > 0) {
          elements.push(flushList(`list-${i}`));
        }
        isInCodeBlock = true;
      }
      continue;
    }
    
    if (isInCodeBlock) {
      codeBlockLines.push(line);
      continue;
    }

    const bulletMatch = line.match(/^(\s*)[-\*•]\s+(.*)/);
    const numMatch = line.match(/^(\s*)(\d+)\.\s+(.*)/);
    
    if (bulletMatch) {
      currentListItems.push({ type: 'ul', text: bulletMatch[2] });
    } else if (numMatch) {
      currentListItems.push({ type: 'ol', text: numMatch[3], num: numMatch[2] });
    } else {
      if (currentListItems.length > 0) {
        elements.push(flushList(`list-${i}`));
      }
      if (line.trim() === '' && elements.length > 0) {
        continue;
      }
      elements.push(parseLine(line, i));
    }
  }

  if (currentListItems.length > 0) {
    elements.push(flushList(`list-final`));
  }

  return <div className="space-y-1.5">{elements}</div>;
}

interface ChatQueriesProps {
  messages: ChatMessage[];
  onSubmitQuery: (query: string) => Promise<void>;
  loading: boolean;
}

export default function ChatQueries({
  messages,
  onSubmitQuery,
  loading,
}: ChatQueriesProps) {
  const [input, setInput] = useState<string>('');
  const [activeTab, setActiveTab] = useState<Record<string, 'answer' | 'grounding' | 'prompt'>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const q = input.trim();
    setInput('');
    onSubmitQuery(q);
  };

  const toggleTab = (msgId: string, tab: 'answer' | 'grounding' | 'prompt') => {
    setActiveTab(prev => ({
      ...prev,
      [msgId]: tab,
    }));
  };

  return (
    <div id="chat-queries-panel" className="bg-[#070c18]/90 backdrop-blur-xl border border-slate-900/80 rounded-2xl p-5 flex flex-col h-full text-slate-100 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] relative overflow-hidden z-10">
      
      {/* Background radial highlight */}
      <div className="absolute -left-16 -top-16 w-36 h-36 bg-emerald-500/5 rounded-full blur-3xl" />

      {/* Header */}
      <div className="flex items-center gap-2 mb-4 shrink-0 relative z-10">
        <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20">
          <Bot className="w-4 h-4" />
        </div>
        <div>
          <h2 className="font-display font-semibold tracking-tight text-white text-xs uppercase">Cognitive Interface</h2>
          <span className="text-[9px] font-mono text-cyan-400 font-semibold tracking-wide block mt-1">RAG RETRIEVAL-REASONING LOOP</span>
        </div>
      </div>

      {/* Messages Sandbox Viewbox */}
      <div className="flex-1 overflow-y-auto mb-4 space-y-4 pr-1 min-h-0 relative z-10">
        <AnimatePresence initial={false}>
          {messages.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="h-full flex flex-col items-center justify-center text-center text-slate-500 p-6 py-12"
            >
              <Sparkles className="w-8 h-8 text-teal-400 mb-2 animate-pulse" style={{ animationDuration: '3s' }} />
              <p className="text-xs font-semibold text-slate-200 font-display uppercase tracking-wider">Query your private database</p>
              <p className="text-[10px] text-slate-500 mt-1.5 max-w-xs leading-relaxed font-sans">
                Type any question below. The system reads your vector map to find similarity fact chunks, splicing them as physical context inside LLM instructions.
              </p>
            </motion.div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              const tab = activeTab[msg.id] || 'answer';

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                  className={`flex gap-2.5 max-w-full ${isUser ? 'justify-end' : 'justify-start'}`}
                  id={`msg-container-${msg.id}`}
                >
                  {/* Bot Icon */}
                  {!isUser && (
                    <div className="w-6.5 h-6.5 rounded-lg bg-slate-950 border border-slate-850 flex items-center justify-center shrink-0 text-sky-400">
                      <Bot className="w-3.5 h-3.5" />
                    </div>
                  )}

                  <div className={`p-3 rounded-xl max-w-[85%] text-[11px] leading-relaxed ${
                    isUser 
                      ? 'bg-sky-500/10 text-sky-100 border border-sky-500/20 rounded-tr-none' 
                      : 'bg-slate-950 text-slate-200 border border-slate-800/80 rounded-tl-none'
                  }`}>
                    {isUser ? (
                      <div className="font-sans font-medium whitespace-pre-wrap">{msg.text}</div>
                    ) : (
                      <div>
                        {/* Interactive Tabs for Educational Transparency */}
                        {msg.retrievedChunks && msg.retrievedChunks.length > 0 && (
                          <div className="flex items-center gap-1 border-b border-slate-900 pb-1.5 mb-2 overflow-x-auto">
                            <button
                              onClick={() => toggleTab(msg.id, 'answer')}
                              className={`px-2 py-0.5 rounded text-[8.5px] font-mono transition-all font-bold ${
                                tab === 'answer' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/25' : 'text-slate-500 hover:text-slate-300'
                              }`}
                            >
                              ⭐ AI Answer
                            </button>
                            <button
                              onClick={() => toggleTab(msg.id, 'grounding')}
                              className={`px-2 py-0.5 rounded text-[8.5px] font-mono transition-all font-bold ${
                                tab === 'grounding' ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25' : 'text-slate-500 hover:text-slate-300'
                              }`}
                            >
                              🔍 Grounding ({msg.retrievedChunks.length})
                            </button>
                            <button
                              onClick={() => toggleTab(msg.id, 'prompt')}
                              className={`px-2 py-0.5 rounded text-[8.5px] font-mono transition-all font-bold ${
                                tab === 'prompt' ? 'bg-pink-500/15 text-pink-400 border border-pink-500/25' : 'text-slate-500 hover:text-slate-300'
                              }`}
                            >
                              ✏️ Prompt Context
                            </button>
                          </div>
                        )}

                        {/* Content Panels */}
                        {tab === 'answer' && (
                          <div className="space-y-2 prose prose-invert font-sans text-slate-300">
                            <StructuredMarkdown text={msg.text} />
                          </div>
                        )}

                        {tab === 'grounding' && msg.retrievedChunks && (
                          <div className="space-y-2 mt-1">
                            <span className="text-[9.5px] font-mono font-bold text-emerald-400 block mb-1">
                              Semantically Retrieved Coordinates:
                            </span>
                            {msg.retrievedChunks.map((chunk, idx) => (
                              <div key={idx} className="bg-[#070b14] p-2 rounded-lg border border-slate-900 text-[10px] space-y-1">
                                <div className="flex items-center justify-between text-slate-550">
                                  <span className="font-mono text-slate-400 flex items-center gap-1 text-[8.5px]">
                                    <FileText className="w-3 h-3 text-emerald-550" />
                                    {chunk.documentName} (C#{chunk.index})
                                  </span>
                                  <span className="bg-emerald-500/5 text-emerald-450 px-1 rounded text-[7px] font-mono border border-emerald-500/15">
                                    Cosine Match
                                  </span>
                                </div>
                                <p className="text-slate-300 italic">"{chunk.text}"</p>
                              </div>
                            ))}
                          </div>
                        )}

                        {tab === 'prompt' && msg.promptUsed && (
                          <div className="mt-1 font-mono text-[8.5px]">
                            <span className="text-[9.5px] font-semibold text-pink-400 block mb-1">
                              Raw RAG Prompt Context sent to Gemini API:
                            </span>
                            <pre className="bg-[#070b14] p-2 rounded-lg overflow-x-auto text-slate-400 max-h-44 border border-slate-900 whitespace-pre-wrap text-left leading-tight">
                              {msg.promptUsed}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                    <div className="text-[8px] text-slate-550 mt-1.5 text-right font-mono">
                      {msg.timestamp}
                    </div>
                  </div>

                  {/* User Icon */}
                  {isUser && (
                    <div className="w-6.5 h-6.5 rounded-lg bg-slate-950 border border-sky-500/20 flex items-center justify-center shrink-0 text-sky-400">
                      <User className="w-3.5 h-3.5" />
                    </div>
                  )}
                </motion.div>
              );
            })
          )}
        </AnimatePresence>

        {/* Loading Spinner for prompt computation */}
        {loading && (
          <div className="flex gap-2 justify-start items-center p-2.5 text-xs text-slate-400 bg-slate-950 border border-slate-850 rounded-xl max-w-[280px]">
            <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-sky-500/25 border-t-sky-500" />
            <span className="font-mono text-[9.5px]">Splicing context & parsing similarity...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Query Submission Bar */}
      <form onSubmit={handleSubmit} className="flex gap-2 shrink-0 relative z-10 select-none">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={loading ? "Searching indices..." : "Query your private grounding documents..."}
          disabled={loading}
          className="flex-1 bg-[#05080e] border border-slate-800/80 p-3 rounded-xl text-xs text-slate-150 text-slate-200 placeholder-slate-650 focus:outline-none focus:ring-1 focus:ring-indigo-500/40 focus:border-indigo-500/80 transition-all font-sans"
          id="query-input"
        />
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          type="submit"
          disabled={!input.trim() || loading}
          className="bg-gradient-to-r from-teal-500 to-indigo-600 hover:from-teal-400 hover:to-indigo-500 disabled:from-slate-900 disabled:to-slate-950 text-slate-950 disabled:text-slate-600 px-4 rounded-xl font-bold text-xs shadow-md transition-all flex items-center justify-center shrink-0 cursor-pointer disabled:cursor-not-allowed select-none border-0 min-w-[42px]"
          id="query-submit-btn"
        >
          <Send className="w-4 h-4" />
        </motion.button>
      </form>
    </div>
  );
}
