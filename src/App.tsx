import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import Sidebar from './components/Sidebar';
import NeuralVisibility from './components/NeuralVisibility';
import ChatQueries from './components/ChatQueries';
import DataFeededLogs from './components/DataFeededLogs';
import EducationalInfo from './components/EducationalInfo';
import { DBStats, DocumentData, ChunkData, LogEntry, ChatMessage } from './types';
import { Database, AlertCircle, Folder, Network, MessageSquare, Terminal } from 'lucide-react';

export default function App() {
  const [stats, setStats] = useState<DBStats>({ documentCount: 0, chunkCount: 0, vectorDimensions: 0 });
  const [documents, setDocuments] = useState<DocumentData[]>([]);
  const [chunks, setChunks] = useState<ChunkData[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  
  const [selectedChunk, setSelectedChunk] = useState<ChunkData | null>(null);
  const [retrievedIds, setRetrievedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Mobile active navigation segment element
  const [mobileTab, setMobileTab] = useState<'library' | 'map' | 'chat' | 'logs'>('chat');

  // Interactive UI Panel Resizing States (satisfies user intent for live page scaling in full screen)
  const [isDesktop, setIsDesktop] = useState<boolean>(true);
  const [sidebarWidth, setSidebarWidth] = useState<number>(288); // maps to default lg:w-72
  const [rightPanelWidth, setRightPanelWidth] = useState<number>(320); // maps to default lg:w-80
  const [chatHeight, setChatHeight] = useState<number>(280); // default height in pixels for RAG query dock

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const startSidebarResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    
    const onMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      setSidebarWidth(Math.min(500, Math.max(200, startWidth + deltaX)));
    };
    
    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
    
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  const startRightPanelResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = rightPanelWidth;
    
    const onMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      setRightPanelWidth(Math.min(500, Math.max(220, startWidth - deltaX)));
    };
    
    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
    
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  const startChatResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = chatHeight;
    
    const onMouseMove = (moveEvent: MouseEvent) => {
      const deltaY = moveEvent.clientY - startY;
      setChatHeight(Math.min(650, Math.max(150, startHeight - deltaY)));
    };
    
    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
    
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  // Fetch all db states from our custom Express server APIs
  const fetchDbState = useCallback(async () => {
    try {
      const [statsRes, docsRes, chunksRes, logsRes] = await Promise.all([
        fetch('/api/stats'),
        fetch('/api/documents'),
        fetch('/api/chunks'),
        fetch('/api/logs')
      ]);

      if (statsRes.ok) setStats(await statsRes.json());
      if (docsRes.ok) setDocuments(await docsRes.json());
      if (chunksRes.ok) setChunks(await chunksRes.json());
      if (logsRes.ok) setLogs(await logsRes.json());
    } catch (err: any) {
      console.error("Failed to connect with custom AI backing server:", err);
      setErrorMsg("Network latency: backing server booting up. Wait or refresh...");
    }
  }, []);

  // Poll server state initially
  useEffect(() => {
    fetchDbState();
    // Refresh stats periodically
    const timer = setInterval(() => fetchDbState(), 8000);
    return () => clearInterval(timer);
  }, [fetchDbState]);

  // Handler: Ingesting file base64 chunk parameters
  const handleUpload = async (name: string, contentBase64: string, mimeType: string, size: number) => {
    setErrorMsg('');
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, base64Content: contentBase64, mimeType, size }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      // Sync updated cluster lists immediately
      await fetchDbState();
    } catch (err: any) {
      setErrorMsg(`Index failed: ${err.message}`);
    }
  };

  // Handler: Ingesting manual text block directly from Sidebar Text Input
  const handleIngestText = async (name: string, text: string) => {
    setErrorMsg('');
    try {
      const res = await fetch('/api/ingest-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, text }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      // Sync updated cluster lists immediately
      await fetchDbState();
    } catch (err: any) {
      setErrorMsg(`Text Ingest failed: ${err.message}`);
    }
  };

  // Handler: Submitting user query to our RAG server pipelines
  const onSubmitQuery = async (query: string) => {
    setErrorMsg('');
    setLoading(true);

    // Write user query to chats
    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages(prev => [...prev, userMsg]);

    try {
      const res = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || `Server query failed.`);
      }

      const botReply = await res.json();
      
      // Update glowing visualization vectors!
      if (botReply.retrievedChunks && botReply.retrievedChunks.length > 0) {
        const matchIds = botReply.retrievedChunks.map((c: any) => c.id);
        setRetrievedIds(matchIds);
        // Highlight the first match in inspector too
        setSelectedChunk(botReply.retrievedChunks[0]);
      } else {
        setRetrievedIds([]);
      }

      // Write Gemini response to chats
      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        text: botReply.text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        retrievedChunks: botReply.retrievedChunks,
        promptUsed: botReply.promptUsed,
      };
      
      setMessages(prev => [...prev, botMsg]);
      
      // Update logs stream immediately
      await fetchDbState();
    } catch (err: any) {
      setErrorMsg(`Model retrieval failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Handler: Resets database
  const handleResetDb = async () => {
    if (!window.confirm("Are you sure you want to reset and reload seed vector docs?")) return;
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      if (res.ok) {
        setMessages([]);
        setRetrievedIds([]);
        setSelectedChunk(null);
        await fetchDbState();
      }
    } catch (err: any) {
      setErrorMsg(`Reset failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Handler: Wipes database completely to a blank canvas
  const handleWipeDb = async () => {
    if (!window.confirm("Are you sure you want to completely WIPE all documents, chunks, and logs? This will give you a 100% empty canvas.")) return;
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/wipe', { method: 'POST' });
      if (res.ok) {
        setMessages([]);
        setRetrievedIds([]);
        setSelectedChunk(null);
        await fetchDbState();
      }
    } catch (err: any) {
      setErrorMsg(`Wipe failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Handler: Clear logging panel
  const handleClearLogs = async () => {
    try {
      const res = await fetch('/api/logs/clear', { method: 'POST' });
      if (res.ok) {
        await fetchDbState();
      }
    } catch (err: any) {
      setErrorMsg(`Clear logs failed: ${err.message}`);
    }
  };

  return (
    <div className="h-screen max-h-screen w-full overflow-hidden bg-[#02040a] text-slate-200 flex flex-col p-3 md:p-5 font-sans antialiased selection:bg-sky-500/30 selection:text-white relative">
      
      {/* Dynamic Futuristic Space Background Grid & Interactive Aura Glows */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#0f172a_1px,transparent_1px),linear-gradient(to_bottom,#0f172a_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none opacity-40 z-0" />
      <div className="absolute top-0 right-1/4 w-[400px] h-[400px] bg-gradient-to-br from-indigo-500/10 via-purple-500/5 to-transparent rounded-full blur-3xl pointer-events-none z-0 animate-pulse" style={{ animationDuration: '10s' }} />
      <div className="absolute bottom-0 left-1/4 w-[400px] h-[400px] bg-gradient-to-tr from-sky-500/10 via-emerald-500/5 to-transparent rounded-full blur-3xl pointer-events-none z-0 animate-pulse" style={{ animationDuration: '12s' }} />

      {/* 1. Sleek Top Header (Mirrors the requested modern theme aesthetic) */}
      <header className="h-16 shrink-0 border border-slate-900 bg-slate-950/85 backdrop-blur-xl rounded-2xl px-5 flex items-center justify-between mb-3 shadow-2xl relative overflow-hidden z-10">
        {/* Ambient absolute header glows to inspire modern AI look and feel */}
        <div className="absolute top-0 left-1/4 w-32 h-px bg-gradient-to-r from-transparent via-emerald-500/60 to-transparent" />
        <div className="absolute top-0 right-1/4 w-32 h-px bg-gradient-to-r from-transparent via-cyan-500/60 to-transparent" />

        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-600 to-sky-400 flex items-center justify-center font-bold font-display text-slate-950 text-base shadow-lg shadow-sky-500/25 relative group">
            AI
            <span className="absolute -inset-1 rounded-xl bg-sky-500/20 blur opacity-40 group-hover:opacity-75 transition duration-500" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold font-display text-white tracking-tight">OwnAI.core</span>
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono hidden sm:inline bg-slate-900/60 border border-slate-800 px-1.5 py-0.2 rounded">RAG PIPELINE ACTIVE</span>
            </div>
            <span className="text-[9px] text-slate-500 font-mono hidden sm:inline-block tracking-normal">Model Context Protocol (MCP) Server Infrastructure • High Similarity Vectors</span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono">
          <div className="hidden lg:flex items-center gap-4 bg-slate-900/40 px-3.5 py-1.5 rounded-xl border border-slate-900">
            <div className="flex items-center gap-1.5 text-[10px]">
              <span className="text-slate-500 font-bold uppercase">CACHE:</span>
              <span className="text-indigo-400 font-bold">128-BIT</span>
            </div>
            <div className="h-3 w-px bg-slate-800" />
            <div className="flex items-center gap-1.5 text-[10px]">
              <span className="text-slate-500 font-bold uppercase">LLM:</span>
              <span className="text-emerald-400 font-bold">GEMINI 2.5 FLASH</span>
            </div>
          </div>
          <button
            onClick={handleResetDb}
            disabled={loading}
            className="px-4 py-1.5 bg-gradient-to-r from-sky-600 to-sky-500 hover:from-sky-500 hover:to-sky-400 text-slate-950 hover:text-black transition-all text-xs rounded-xl font-bold font-display shadow-lg shadow-sky-500/20 active:scale-95 disabled:opacity-40 disabled:scale-100 cursor-pointer"
          >
            Reload Seed Docs
          </button>
        </div>
      </header>

      {/* Dynamic Error Status header */}
      {errorMsg && (
        <div className="mb-3 shrink-0 bg-red-950/20 border border-red-900/30 p-3 rounded-xl flex items-center justify-between text-xs text-red-400">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-550 text-red-400 animate-pulse" />
            {errorMsg}
          </span>
          <button onClick={() => setErrorMsg('')} className="text-red-500 font-bold hover:text-red-350 ml-2">✕</button>
        </div>
      )}

      {/* Mobile segments tab switcher (visible strictly on small-to-medium displays, hidden on desktop: lg) */}
      <div className="lg:hidden shrink-0 grid grid-cols-4 gap-1 bg-slate-950/50 p-1 rounded-2xl border border-slate-900 mb-3 shadow-md">
        <button
          onClick={() => setMobileTab('library')}
          className={`py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-1 font-semibold text-[10px] transition-all ${
            mobileTab === 'library'
              ? 'bg-sky-500/10 text-sky-400 border border-sky-500/25 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <Folder className="w-4 h-4" />
          <span>Library</span>
        </button>
        <button
          onClick={() => setMobileTab('map')}
          className={`py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-1 font-semibold text-[10px] transition-all ${
            mobileTab === 'map'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <Network className="w-4 h-4" />
          <span>Neural Map</span>
        </button>
        <button
          onClick={() => setMobileTab('chat')}
          className={`py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-1 font-semibold text-[10px] transition-all ${
            mobileTab === 'chat'
              ? 'bg-pink-500/10 text-pink-400 border border-pink-500/25 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>AI Chat</span>
        </button>
        <button
          onClick={() => setMobileTab('logs')}
          className={`py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-1 font-semibold text-[10px] transition-all ${
            mobileTab === 'logs'
              ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <Terminal className="w-4 h-4" />
          <span>Logs & Info</span>
        </button>
      </div>

      {/* Main Structural Layout Grid - Unified flexbox system with mobile responsive visibility triggers */}
      <div className="flex-1 flex flex-col lg:flex-row gap-0 min-h-0 overflow-hidden relative z-10">
        
        {/* Column 1: Left control panel deck (Sidebar module) */}
        <div 
          style={{ width: (isDesktop && mobileTab !== 'library') ? `${sidebarWidth}px` : '100%' }}
          className={`flex flex-col shrink-0 min-h-0 ${mobileTab === 'library' ? 'flex h-full' : 'hidden lg:flex'}`}
        >
          <Sidebar
            stats={stats}
            documents={documents}
            onUpload={handleUpload}
            onIngestText={handleIngestText}
            onResetDb={handleResetDb}
            onWipeDb={handleWipeDb}
            onClearLogs={handleClearLogs}
            loading={loading}
          />
        </div>

        {/* Column 1 to Column 2 Resizer */}
        <div 
          onMouseDown={startSidebarResize}
          className="hidden lg:flex items-center justify-center w-2.5 shrink-0 cursor-col-resize hover:bg-teal-500/10 focus:bg-teal-500/20 active:bg-teal-500/20 transition-all z-20 group h-full relative"
          title="Drag to adjust Knowledge Base width"
        >
          <div className="w-[1px] h-full bg-slate-900 group-hover:bg-teal-500/45 group-active:bg-teal-500 transition-colors" />
          <div className="absolute top-1/2 -translate-y-1/2 w-1.5 h-6 rounded-full bg-slate-950/90 group-hover:bg-teal-400 group-active:bg-teal-300 border border-slate-900 flex flex-col justify-around py-1 items-center shadow-lg shadow-black/80">
            <span className="w-0.5 h-[2px] bg-slate-500 rounded-full shrink-0" />
            <span className="w-0.5 h-[2px] bg-slate-500 rounded-full shrink-0" />
            <span className="w-0.5 h-[2px] bg-slate-500 rounded-full shrink-0" />
          </div>
        </div>

        {/* Column 2: Middle Main Dashboard (Vis coordinates & interactive conversation loop) */}
        <div className={`flex-1 flex flex-col gap-0 min-h-0 ${
          mobileTab === 'map' || mobileTab === 'chat' ? 'flex h-full' : 'hidden lg:flex'
        }`}>
          {/* Neural vector layout density system */}
          <div className={`flex-1 min-h-[120px] relative ${mobileTab === 'map' ? 'block h-full' : 'hidden lg:block'}`}>
            <NeuralVisibility
              chunks={chunks}
              retrievedIds={retrievedIds}
              selectedChunk={selectedChunk}
              onSelectChunk={setSelectedChunk}
            />
          </div>

          {/* Middle Neural Map to Chat Resizer */}
          <div 
            onMouseDown={startChatResize}
            className="hidden lg:flex h-2.5 shrink-0 cursor-row-resize items-center justify-center hover:bg-pink-500/10 focus:bg-pink-500/20 active:bg-pink-500/20 transition-all z-20 group w-full relative"
            title="Drag to adjust Chat terminal height"
          >
            <div className="h-[1px] w-full bg-slate-900 group-hover:bg-pink-500/40 group-active:bg-pink-500 transition-colors" />
            <div className="absolute left-1/2 -translate-x-1/2 h-1.5 w-6 rounded-full bg-slate-950/90 group-hover:bg-pink-400 group-active:bg-pink-300 border border-slate-900 flex justify-around px-1 items-center shadow-lg shadow-black/80">
              <span className="h-0.5 w-[2px] bg-slate-500 rounded-full shrink-0" />
              <span className="h-0.5 w-[2px] bg-slate-500 rounded-full shrink-0" />
              <span className="h-0.5 w-[2px] bg-slate-500 rounded-full shrink-0" />
            </div>
          </div>

          {/* Conversational AI panel */}
          <div 
            style={{ height: (isDesktop && mobileTab !== 'chat') ? `${chatHeight}px` : undefined }}
            className={`min-h-0 ${
              mobileTab === 'chat' ? 'flex-1 h-full' : 'shrink-0 block'
            } ${mobileTab === 'chat' ? '' : 'hidden lg:block'}`}
          >
            <ChatQueries
              messages={messages}
              onSubmitQuery={onSubmitQuery}
              loading={loading}
            />
          </div>
        </div>

        {/* Column 2 to Column 3 Resizer */}
        <div 
          onMouseDown={startRightPanelResize}
          className="hidden lg:flex items-center justify-center w-2.5 shrink-0 cursor-col-resize hover:bg-indigo-500/10 focus:bg-indigo-500/20 active:bg-indigo-500/20 transition-all z-20 group h-full relative"
          title="Drag to adjust logs panel width"
        >
          <div className="w-[1px] h-full bg-slate-900 group-hover:bg-indigo-500/45 group-active:bg-indigo-500 transition-colors" />
          <div className="absolute top-1/2 -translate-y-1/2 w-1.5 h-6 rounded-full bg-slate-950/90 group-hover:bg-indigo-400 group-active:bg-indigo-300 border border-slate-900 flex flex-col justify-around py-1 items-center shadow-lg shadow-black/80">
            <span className="w-0.5 h-[2px] bg-slate-500 rounded-full shrink-0" />
            <span className="w-0.5 h-[2px] bg-slate-500 rounded-full shrink-0" />
            <span className="w-0.5 h-[2px] bg-slate-500 rounded-full shrink-0" />
          </div>
        </div>

        {/* Column 3: Right informational workspace metrics */}
        <div 
          style={{ width: (isDesktop && mobileTab !== 'logs') ? `${rightPanelWidth}px` : '100%' }}
          className={`flex flex-col gap-4 shrink-0 min-h-0 overflow-y-auto lg:overflow-visible ${
            mobileTab === 'logs' ? 'flex h-full' : 'hidden lg:flex'
          }`}
        >
          {/* Live pipeline action tracking */}
          <div className="flex-1 min-h-[220px] lg:min-h-0">
            <DataFeededLogs
              logs={logs}
            />
          </div>
          {/* Conceptual learning helpers */}
          <div className="h-[210px] shrink-0">
            <EducationalInfo />
          </div>
        </div>

      </div>

      {/* Footer copyright */}
      <footer className="h-6 shrink-0 flex items-center justify-between text-[9px] font-mono text-slate-600 mt-2 border-t border-slate-900/60 pt-2 shrink-0">
        <span>OwnAI Studio Learn Hub • Sandbox Simulator</span>
        <span className="hidden sm:inline">Port 3000 Ingress Layer • Encrypted Multi-Tier Neural Map v3.5</span>
      </footer>
    </div>
  );
}
