import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { DBStats, DocumentData } from '../types.js';
import { 
  Upload, FolderPlus, Trash2, FileText, BarChart, 
  ChevronDown, Cpu, AlertTriangle
} from 'lucide-react';

interface SidebarProps {
  stats: DBStats;
  documents: DocumentData[];
  onUpload: (name: string, contentBase64: string, mimeType: string, size: number) => Promise<void>;
  onIngestText: (name: string, text: string) => Promise<void>;
  onResetDb: () => Promise<void>;
  onWipeDb: () => Promise<void>;
  onClearLogs: () => Promise<void>;
  loading: boolean;
}

export default function Sidebar({
  stats,
  documents,
  onUpload,
  onIngestText,
  onResetDb,
  onWipeDb,
  onClearLogs,
  loading,
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<string>('');
  
  // Custom states for manual text input box ingestion
  const [docTitle, setDocTitle] = useState<string>('');
  const [docContent, setDocContent] = useState<string>('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await processUploadFile(e.target.files[0]);
    }
  };

  const processUploadFile = async (file: File) => {
    try {
      setUploadProgress(`Parsing ${file.name}...`);
      const reader = new FileReader();
      
      reader.onload = async () => {
        const rawResult = reader.result as string;
        // Split out the header base64 part
        const base64Content = rawResult.split(',')[1] || rawResult;
        
        await onUpload(file.name, base64Content, file.type, file.size);
        setUploadProgress('');
        if (fileInputRef.current) fileInputRef.current.value = '';
      };
      
      reader.onerror = () => {
        setUploadProgress('Error reading file.');
      };
  
      reader.readAsDataURL(file);
    } catch (err: any) {
      setUploadProgress(`Upload error: ${err.message}`);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processUploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleManualIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docContent.trim()) return;
    
    const title = docTitle.trim() || `manual_doc_${Date.now().toString().slice(-4)}`;
    try {
      setUploadProgress("Embedding index vector...");
      await onIngestText(title, docContent);
      setDocTitle('');
      setDocContent('');
      setUploadProgress('');
    } catch (err: any) {
      setUploadProgress(`Ingest error: ${err.message}`);
    }
  };

  return (
    <div id="sidebar-panel" className="bg-[#070c18]/90 backdrop-blur-xl border border-slate-900/80 rounded-2xl p-5 flex flex-col h-full text-slate-200 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] overflow-y-auto select-none relative z-10">
      
      {/* Background radial atmosphere glow */}
      <div className="absolute -left-16 -top-16 w-36 h-36 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -right-16 -bottom-16 w-36 h-36 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Title Block with premium display typography */}
      <div className="flex items-center gap-2.5 mb-5 shrink-0 relative">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 via-teal-400 to-cyan-400 flex items-center justify-center text-slate-950 font-black font-display text-sm shadow-md shadow-teal-500/20 relative overflow-hidden group">
          <span className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition duration-300" />
          KB
        </div>
        <div>
          <h1 className="font-display font-bold tracking-tight text-white leading-none text-xs uppercase">Knowledge Base</h1>
          <span className="text-[9px] font-mono text-cyan-400/95 tracking-wider font-semibold">COGNITIVE ENGINE v3.5</span>
        </div>
      </div>

      {/* Database Statistics Card */}
      <div className="mb-4 bg-slate-950/80 p-3.5 rounded-xl border border-slate-900/80 space-y-3 shrink-0 shadow-lg relative overflow-hidden">
        {/* Modern decorative element */}
        <div className="absolute top-0 right-0 w-8 h-8 bg-gradient-to-bl from-teal-500/10 to-transparent rounded-bl-full pointer-events-none" />
        
        <span className="text-[8.5px] uppercase tracking-wider font-extrabold text-slate-400 font-mono flex items-center gap-1.5">
          <BarChart className="w-3.5 h-3.5 text-teal-400 animate-pulse" /> Live index metrics
        </span>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-slate-900/50 p-2 rounded-xl border border-slate-900/80 hover:bg-slate-900/80 transition-all duration-300">
            <span className="text-slate-500 text-[8px] block uppercase font-mono tracking-widest">Files</span>
            <span className="text-xs font-mono font-bold text-slate-100" id="docs-count">{stats.documentCount}</span>
          </div>
          <div className="bg-slate-900/50 p-2 rounded-xl border border-slate-900/80 hover:bg-indigo-950/10 hover:border-indigo-900/40 transition-all duration-300">
            <span className="text-slate-500 text-[8px] block uppercase font-mono tracking-widest">Chunks</span>
            <span className="text-xs font-mono font-bold text-indigo-400" id="chunks-count">{stats.chunkCount}</span>
          </div>
          <div className="bg-slate-900/50 p-2 rounded-xl border border-slate-900/80 hover:bg-teal-950/10 hover:border-teal-900/40 transition-all duration-300">
            <span className="text-slate-500 text-[8px] block uppercase font-mono tracking-widest">Dims</span>
            <span className="text-xs font-mono font-bold text-teal-450 text-teal-300" id="dims-count">{stats.vectorDimensions}</span>
          </div>
        </div>
        {/* Core status line */}
        <div className="bg-[#05080f] p-2 rounded-xl border border-slate-900 text-[8.5px] flex items-center justify-between text-slate-400 select-none">
          <span className="flex items-center gap-1.5 font-mono">
            <Cpu className="w-3.5 h-3.5 text-indigo-400 animate-pulse" /> Neural Core Alignment
          </span>
          <span className="bg-emerald-500/10 text-emerald-400 px-1.5 py-0.5 rounded font-mono text-[8px] font-extrabold tracking-widest border border-emerald-500/20 shadow-sm animate-pulse">
            ONLINE
          </span>
        </div>
      </div>

      {/* Simultaneous Feed Channels */}
      <div className="space-y-4 mb-4 shrink-0">
        
        {/* Option 1: File drag block */}
        <div className="space-y-2">
          <span className="text-[9px] uppercase font-extrabold text-teal-400 tracking-wider font-mono block">1. Index file document</span>
          <motion.div
            whileHover={{ scale: 1.02, translateY: -2 }}
            whileTap={{ scale: 0.98 }}
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border border-dashed rounded-xl p-3 text-center cursor-pointer transition-all duration-300 flex flex-col items-center justify-center min-h-[90px] ${
              dragActive 
                ? 'border-teal-400 bg-teal-500/10 shadow-[0_0_15px_rgba(20,184,166,0.15)] white' 
                : 'border-slate-800/80 hover:border-teal-500/40 bg-slate-950/60 hover:bg-slate-950/90 hover:shadow-lg'
            }`}
            id="upload-drag-area"
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="*"
              className="hidden"
              id="file-accessor-input"
            />
            <Upload className="w-4 h-4 text-teal-400/80 mb-1.5 group-hover:animate-bounce" />
            <p className="text-[10px] font-sans text-slate-200 font-bold leading-tight">Drag or Click to Index File</p>
            <p className="text-[8px] text-slate-500 mt-1 uppercase font-mono tracking-widest">Images, PDFs, Spreadsheets, JSON, & Text</p>
          </motion.div>
        </div>

        {/* Option 2: Text ingest form */}
        <div className="space-y-2">
          <span className="text-[9px] uppercase font-extrabold text-indigo-400 tracking-wider font-mono block">2. Ingest custom text facts</span>
          <form onSubmit={handleManualIngest} className="space-y-2.5 bg-slate-950/60 p-3.5 rounded-xl border border-slate-900/80 flex flex-col shadow-inner">
            <input
              type="text"
              placeholder="Name (e.g. alignment_directives)"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              className="w-full bg-[#05080e] border border-slate-800/80 p-2 rounded-lg text-[10px] text-slate-200 placeholder-slate-650 focus:outline-none focus:ring-1 focus:ring-indigo-500/40 focus:border-indigo-500/80 font-mono transition-all duration-200"
              required
              id="manual-doc-title-input"
            />
            <textarea
              placeholder="Type or paste custom factual lines to map directly..."
              value={docContent}
              onChange={(e) => setDocContent(e.target.value)}
              rows={3}
              className="w-full bg-[#05080e] border border-slate-800/80 p-2 rounded-lg text-[10px] text-slate-200 placeholder-slate-650 focus:outline-none focus:ring-1 focus:ring-indigo-500/40 focus:border-indigo-500/80 resize-none font-mono text-left leading-relaxed min-h-[55px] transition-all duration-200"
              required
              id="manual-doc-text-textarea"
            />
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              type="submit"
              disabled={loading || !docContent.trim()}
              className="w-full bg-gradient-to-r from-teal-500 to-indigo-600 hover:from-teal-400 hover:to-indigo-500 disabled:from-slate-900 disabled:to-slate-950 text-slate-950 disabled:text-slate-600 font-bold py-2 px-3 rounded-lg text-[9.5px] font-display transition-all disabled:opacity-45 select-none cursor-pointer flex items-center justify-center gap-1.5 shadow-md shadow-teal-500/5 hover:shadow-teal-500/10"
              id="manual-doc-submit-btn"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              Index Inline Text
            </motion.button>
          </form>
        </div>

        {uploadProgress && (
          <p className="text-[9.5px] font-mono text-sky-400 animate-pulse text-center">
            {uploadProgress}
          </p>
        )}
      </div>

      {/* List of Indexed Files */}
      <div className="flex-1 overflow-y-auto mb-4 space-y-1.5 min-h-[120px] pr-1">
        <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider font-mono block mb-1">
          Indexed Resources ({documents.length})
        </span>
        <AnimatePresence initial={false}>
          {documents.length === 0 ? (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-[9.5px] text-slate-500 text-center py-4 bg-slate-950/20 rounded-lg border border-slate-900"
            >
              No active knowledge files.
            </motion.p>
          ) : (
            documents.map(doc => (
              <motion.div
                key={doc.id}
                initial={{ opacity: 0, scale: 0.95, y: 5 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -5 }}
                whileHover={{ scale: 1.01, backgroundColor: 'rgba(15, 23, 42, 0.6)', borderColor: 'rgba(20, 184, 166, 0.2)' }}
                className="group flex items-center justify-between p-2 rounded-lg bg-slate-950/40 hover:bg-slate-950 transition border border-slate-900"
                id={`indexed-file-${doc.id}`}
              >
                <div className="flex items-center gap-2 overflow-hidden flex-1">
                  <FileText className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                  <div className="overflow-hidden">
                    <p className="text-[10px] font-bold text-slate-200 line-clamp-1 leading-none font-mono">
                      {doc.name}
                    </p>
                    <span className="text-[8px] text-slate-500 font-mono">
                      {(doc.size / 1024).toFixed(1)} KB • {doc.chunkCount} vectors
                    </span>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Administrative Control deck */}
      <div className="mt-auto pt-3 border-t border-slate-900/80 flex flex-col gap-2 shrink-0">
        <motion.button
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
          onClick={onClearLogs}
          disabled={loading}
          className="w-full bg-slate-905 bg-slate-950 hover:bg-slate-900 disabled:opacity-40 text-slate-400 hover:text-slate-200 py-2 px-3 rounded-lg border border-slate-900 transition flex items-center justify-center gap-1.5 text-[9.5px] cursor-pointer font-mono"
          id="clear-logs-btn"
        >
          <Trash2 className="w-3.5 h-3.5 text-slate-500" />
          Clear Log Trail
        </motion.button>
        <motion.button
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
          onClick={onWipeDb}
          disabled={loading}
          className="w-full bg-red-950/20 hover:bg-red-950/45 disabled:opacity-40 text-red-400 hover:text-red-300 py-2 px-3 rounded-lg border border-red-900/30 transition flex items-center justify-center gap-1.5 text-[9.5px] font-bold cursor-pointer font-display"
          id="wipe-db-btn"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Purge Database Completely
        </motion.button>
      </div>
    </div>
  );
}
