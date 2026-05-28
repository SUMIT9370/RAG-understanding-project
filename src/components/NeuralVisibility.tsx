import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChunkData } from '../types.js';
import { Network, ZoomIn, ZoomOut, Database, Search, Activity, Sparkles } from 'lucide-react';

// Light-fidelity client-side tokenizer for real-time mathematical simulation
function tokenizeText(text: string): Record<string, number> {
  const words = text.toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter(w => w.length > 2);
  
  const tf: Record<string, number> = {};
  const stopWords = new Set([
    "the", "and", "for", "are", "this", "that", "with", "from", "about", 
    "your", "what", "here", "will", "been", "was", "were", "but", "not",
    "can", "has", "how", "you", "our", "their", "they", "its", "then"
  ]);

  for (const w of words) {
    if (!stopWords.has(w)) {
      tf[w] = (tf[w] || 0) + 1;
    }
  }
  return tf;
}

function computeCosineSim(tf1: Record<string, number>, tf2: Record<string, number>): number {
  let dotProduct = 0;
  let norm1 = 0;
  let norm2 = 0;
  
  const allKeys = new Set([...Object.keys(tf1), ...Object.keys(tf2)]);
  for (const key of allKeys) {
    const val1 = tf1[key] || 0;
    const val2 = tf2[key] || 0;
    dotProduct += val1 * val2;
  }
  
  for (const key in tf1) {
    norm1 += tf1[key] * tf1[key];
  }
  for (const key in tf2) {
    norm2 += tf2[key] * tf2[key];
  }
  
  if (norm1 === 0 || norm2 === 0) return 0;
  return dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2));
}

interface NeuralVisibilityProps {
  chunks: ChunkData[];
  retrievedIds: string[];
  selectedChunk: ChunkData | null;
  onSelectChunk: (chunk: ChunkData | null) => void;
}

export default function NeuralVisibility({
  chunks,
  retrievedIds,
  selectedChunk,
  onSelectChunk,
}: NeuralVisibilityProps) {
  const [zoom, setZoom] = useState<number>(1);
  const [showHelper, setShowHelper] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Computes direct relative weights of text query typed by search box over all coordinates in real time
  const searchSimilarities = useMemo(() => {
    if (!searchQuery.trim()) return {};
    const tfQuery = tokenizeText(searchQuery);
    const sims: Record<string, number> = {};
    chunks.forEach(c => {
      const tfChunk = tokenizeText(c.text);
      sims[c.id] = computeCosineSim(tfQuery, tfChunk);
    });
    return sims;
  }, [chunks, searchQuery]);

  // Derived sorted list of sandbox search matches
  const sortedSearchMatches = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return chunks
      .map(c => ({ chunk: c, sim: searchSimilarities[c.id] || 0 }))
      .filter(item => item.sim > 0.02)
      .sort((a, b) => b.sim - a.sim)
      .slice(0, 5);
  }, [chunks, searchQuery, searchSimilarities]);

  // Calculate similarity links inside the client for rendering the lines!
  const links = useMemo(() => {
    const results: { from: ChunkData; to: ChunkData; similarity: number }[] = [];
    if (chunks.length < 2) return results;

    // To prevent infinite lines, match nearest neighbor on vector values
    for (let i = 0; i < chunks.length; i++) {
      let nearestIndex = -1;
      let highestSimilarity = -1;

      for (let j = 0; j < chunks.length; j++) {
        if (i === j) continue;
        const v1 = chunks[i].vector;
        const v2 = chunks[j].vector;

        // Compute Cosine similarity on the vectors
        let dot = 0;
        let sumSqr1 = 0;
        let sumSqr2 = 0;
        const length = Math.min(v1.length, v2.length);
        
        for (let k = 0; k < length; k++) {
          dot += v1[k] * v2[k];
          sumSqr1 += v1[k] * v1[k];
          sumSqr2 += v2[k] * v2[k];
        }
        
        const sim = sumSqr1 && sumSqr2 ? dot / (Math.sqrt(sumSqr1) * Math.sqrt(sumSqr2)) : 0;
        if (sim > highestSimilarity) {
          highestSimilarity = sim;
          nearestIndex = j;
        }
      }

      if (nearestIndex !== -1 && highestSimilarity > 0.02) {
        results.push({
          from: chunks[i],
          to: chunks[nearestIndex],
          similarity: highestSimilarity,
        });
      }
    }
    return results;
  }, [chunks]);

  // Find currently retrieved chunk items in the database
  const retrievedChunksList = useMemo(() => {
    return chunks.filter(c => retrievedIds.includes(c.id));
  }, [chunks, retrievedIds]);

  // Compute a beautiful physical center of gravity representing the User Search Query Vector
  const queryNodeCoord = useMemo(() => {
    if (retrievedChunksList.length === 0) return null;
    let sumX = 0;
    let sumY = 0;
    retrievedChunksList.forEach(c => {
      sumX += c.x;
      sumY += c.y;
    });
    // Offset slightly above the average cluster location for a beautiful spatial layout
    return {
      x: Math.round(sumX / retrievedChunksList.length),
      y: Math.max(90, Math.round(sumY / retrievedChunksList.length) - 50),
    };
  }, [retrievedChunksList]);

  return (
    <div id="neural-panel" className="bg-[#070c18]/90 backdrop-blur-xl border border-slate-900/80 rounded-2xl p-5 flex flex-col h-full text-slate-200 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] relative overflow-hidden z-10">
      
      {/* Background ambient atmospheres */}
      <div className="absolute -right-16 -top-16 w-36 h-36 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex items-center justify-between mb-4 shrink-0 relative z-10">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20">
            <Network className="w-4 h-4 animate-spin" style={{ animationDuration: '16s' }} />
          </div>
          <div>
            <h2 className="font-display font-semibold tracking-tight text-white text-xs leading-none uppercase">Neural Vector Space</h2>
            <span className="text-[9px] font-mono text-cyan-400 font-semibold tracking-wide">REAL-TIME SIMILARITY MODELING</span>
          </div>
        </div>

        {/* Zoom & Reset UI */}
        <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-850">
          <button
            onClick={() => setZoom(z => Math.max(0.6, z - 0.2))}
            className="p-1 rounded-md text-slate-450 hover:text-slate-200 hover:bg-slate-800 transition"
            title="Zoom Out"
            id="btn-zoom-out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[9px] font-mono w-8 text-center text-slate-400">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom(z => Math.min(2.0, z + 0.2))}
            className="p-1 rounded-md text-slate-450 hover:text-slate-200 hover:bg-slate-800 transition"
            title="Zoom In"
            id="btn-zoom-in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 📡 Interactive Vector Similarity Search Sandbox */}
      {chunks.length > 0 && (
        <div className="mb-4 shrink-0 bg-slate-950/80 border border-slate-900 rounded-xl p-2 flex items-center gap-2.5 relative z-10">
          <div className="flex-1 relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-cyan-500" />
            <input
              type="text"
              placeholder="Live Cosine Similarity Sandbox... (Type 'rag', 'vector', 'standard' to project alignments)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#03060c] border border-slate-905 text-xs rounded-lg pl-8 pr-12 py-1.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 font-sans transition"
              id="neural-search-input"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] text-slate-500 hover:text-slate-350 bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded cursor-pointer transition-colors"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5 bg-[#03060c] px-2.5 py-1.5 rounded-lg border border-slate-900 text-[10px] font-mono text-cyan-400">
            <Activity className="w-3 h-3 text-cyan-400 animate-pulse" />
            <span className="hidden sm:inline font-bold">SANDBOX ACTIVE</span>
          </div>
        </div>
      )}

      {/* Main Canvas Viewport */}
      <div className="flex-1 relative border border-slate-850 bg-slate-950/70 rounded-2xl overflow-hidden min-h-[200px] z-10">
        {chunks.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-500 bg-[#060913]/30">
            <Database className="w-10 h-10 text-slate-800 mb-2 animate-bounce" />
            <p className="text-xs font-sans font-semibold text-slate-450 text-slate-400">Database Empty</p>
            <p className="text-[9.5px] text-slate-600 mt-1 max-w-xs leading-relaxed">
              Drag spreadsheet data or type inline elements on the library deck to map dynamic multi-axis nodes.
            </p>
          </div>
        ) : (
          <svg
            className="w-full h-full cursor-grab active:cursor-grabbing transition-transform duration-300 ease-out"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
            viewBox="0 0 600 400"
            id="vectors-svg-canvas"
          >
            <defs>
              <radialGradient id="glowGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="queryGlowGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ec4899" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#ec4899" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="searchGlowGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="linkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.1" />
              </linearGradient>
            </defs>

            {/* Render Links (Cosine connections) */}
            {links.map((link, idx) => (
              <line
                key={`link-${idx}`}
                x1={link.from.x}
                y1={link.from.y}
                x2={link.to.x}
                y2={link.to.y}
                stroke="url(#linkGrad)"
                strokeWidth={Math.max(1, link.similarity * 4.5)}
                strokeDasharray="4 2"
                opacity={0.65}
              />
            ))}

            {/* Sandbox similarity lasers mapping query to chunk targets */}
            {searchQuery.trim() && chunks.map((chunk) => {
              const sim = searchSimilarities[chunk.id] || 0;
              if (sim < 0.15) return null;
              return (
                <line
                  key={`search-link-${chunk.id}`}
                  x1={300}
                  y1={150}
                  x2={chunk.x}
                  y2={chunk.y}
                  stroke="#22d3ee"
                  strokeWidth={Math.max(1.5, sim * 5)}
                  strokeDasharray="2 3"
                  className="animate-pulse"
                  opacity={0.8}
                />
              );
            })}

            {/* Pulsing glow circles for RETRIEVED elements via actual RAG pipeline */}
            {chunks.map((chunk) => {
              const isRetrieved = retrievedIds.includes(chunk.id);
              if (!isRetrieved) return null;
              return (
                <g key={`glow-${chunk.id}`}>
                  <circle
                    cx={chunk.x}
                    cy={chunk.y}
                    r={26}
                    fill="url(#glowGrad)"
                    className="animate-ping"
                    style={{ animationDuration: '3.5s' }}
                  />
                  <circle
                    cx={chunk.x}
                    cy={chunk.y}
                    r={15}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="1.5"
                    strokeDasharray="2 2"
                    opacity={0.7}
                    className="animate-spin"
                    style={{ transformOrigin: `${chunk.x}px ${chunk.y}px`, animationDuration: '8s' }}
                  />
                </g>
              );
            })}

            {/* Pulsing neon cyan halo circles for client search active highlights */}
            {searchQuery.trim() && chunks.map((chunk) => {
              const sim = searchSimilarities[chunk.id] || 0;
              if (sim < 0.15) return null;
              return (
                <g key={`search-glow-${chunk.id}`}>
                  <circle
                    cx={chunk.x}
                    cy={chunk.y}
                    r={32}
                    fill="url(#searchGlowGrad)"
                    className="animate-ping"
                    style={{ animationDuration: '4s' }}
                  />
                  <circle
                    cx={chunk.x}
                    cy={chunk.y}
                    r={18}
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="1.5"
                    strokeDasharray="1 3"
                    opacity={0.8}
                    className="animate-spin"
                    style={{ transformOrigin: `${chunk.x}px ${chunk.y}px`, animationDuration: '10s' }}
                  />
                </g>
              );
            })}

            {/* Render Nodes */}
            {chunks.map((chunk) => {
              const isSelected = selectedChunk?.id === chunk.id;
              const isRetrieved = retrievedIds.includes(chunk.id);
              const searchSim = searchSimilarities[chunk.id] || 0;
              const hasSearchHighlight = searchQuery.trim() && searchSim > 0.15;
              
              let fill = '#0ea5e9'; // electric sky-500
              let stroke = '#e0f2fe'; // sky-100
              let r = 9;

              if (hasSearchHighlight) {
                fill = '#06b6d4'; // sandbox cyan highlight
                stroke = '#cffafe';
                r = 11.5;
              } else if (isRetrieved) {
                fill = '#10b981'; // vivid green
                stroke = '#f0fdf4';
                r = 12;
              } else if (isSelected) {
                fill = '#ec4899'; // selected hot pink
                stroke = '#fdf2f8';
                r = 11;
              }

              return (
                <g
                  key={chunk.id}
                  className="cursor-pointer group"
                  onClick={() => onSelectChunk(isSelected ? null : chunk)}
                  id={`node-${chunk.id}`}
                >
                  <circle
                    cx={chunk.x}
                    cy={chunk.y}
                    r={r + 3}
                    fill="transparent"
                    className="group-hover:fill-slate-800/40 transition-colors"
                  />
                  <circle
                    cx={chunk.x}
                    cy={chunk.y}
                    r={r}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isSelected || hasSearchHighlight ? 2.5 : 1.5}
                    className="transition-all duration-300 hover:scale-125"
                  />
                  <text
                    x={chunk.x}
                    y={chunk.y + 3}
                    textAnchor="middle"
                    fill="#fff"
                    className="font-mono text-[6.5px] font-bold select-none pointer-events-none"
                    id={`label-${chunk.id}`}
                  >
                    {chunk.index}
                  </text>
                  <title>
                    {`[File: ${chunk.documentName}] Chunk #${chunk.index}\n\n"${chunk.text.substring(0, 120)}..."${searchQuery.trim() ? `\nReal-time Sim alignment: ${Math.round(searchSim * 100)}%` : ''}`}
                  </title>
                </g>
              );
            })}

            {/* Draw dynamic laser line guides from User Query Node out to retrieving entities */}
            {queryNodeCoord && retrievedChunksList.map((chunk) => (
              <line
                key={`query-link-${chunk.id}`}
                x1={queryNodeCoord.x}
                y1={queryNodeCoord.y}
                x2={chunk.x}
                y2={chunk.y}
                stroke="#ec4899"
                strokeWidth="1.5"
                className="animate-pulse"
                strokeDasharray="4 2"
                opacity={0.8}
              />
            ))}

            {/* Simulated Live Local Sandbox Search Vector bubble */}
            {searchQuery.trim() && (
              <g className="animate-pulse" style={{ transformOrigin: '300px 150px' }}>
                <circle
                  cx={300}
                  cy={150}
                  r={22}
                  fill="url(#searchGlowGrad)"
                  className="animate-ping"
                  style={{ animationDuration: '3s' }}
                />
                <circle
                  cx={300}
                  cy={150}
                  r={8}
                  fill="#06b6d4"
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                <g>
                  <rect
                    x={255}
                    y={120}
                    width={90}
                    height={13}
                    rx={2.5}
                    fill="#05070e"
                    stroke="#06b6d4"
                    strokeWidth="1.2"
                  />
                  <text
                    x={300}
                    y={129}
                    textAnchor="middle"
                    fill="#fff"
                    className="font-mono text-[6.5px] font-bold tracking-wider select-none pointer-events-none"
                  >
                    🎯 TESTER VECTOR
                  </text>
                </g>
              </g>
            )}

            {/* Glowing Hot Pink "ACTIVE QUERY VECTOR" Physical Bubble representing User Question */}
            {queryNodeCoord && (
              <g className="animate-bounce" style={{ transformOrigin: `${queryNodeCoord.x}px ${queryNodeCoord.y}px`, animationDuration: '4s' }}>
                <circle
                  cx={queryNodeCoord.x}
                  cy={queryNodeCoord.y}
                  r={26}
                  fill="url(#queryGlowGrad)"
                  className="animate-ping"
                  style={{ animationDuration: '2.5s' }}
                />
                
                <circle
                  cx={queryNodeCoord.x}
                  cy={queryNodeCoord.y}
                  r={15}
                  fill="none"
                  stroke="#ec4899"
                  strokeWidth="1.5"
                  strokeDasharray="3 2"
                  className="animate-spin"
                  style={{ transformOrigin: `${queryNodeCoord.x}px ${queryNodeCoord.y}px`, animationDuration: '9s' }}
                />

                <circle
                  cx={queryNodeCoord.x}
                  cy={queryNodeCoord.y}
                  r={8}
                  fill="#ec4899"
                  stroke="#ffffff"
                  strokeWidth="2"
                />

                <g>
                  <rect
                    x={queryNodeCoord.x - 42}
                    y={queryNodeCoord.y - 26}
                    width={84}
                    height={12}
                    rx={2.5}
                    fill="#05070e"
                    stroke="#ec4899"
                    strokeWidth="1"
                  />
                  <text
                    x={queryNodeCoord.x}
                    y={queryNodeCoord.y - 17}
                    textAnchor="middle"
                    fill="#fff"
                    className="font-mono text-[7px] font-bold select-none pointer-events-none"
                  >
                    📡 ALIGNED VECTOR
                  </text>
                </g>
              </g>
            )}
          </svg>
        )}

        {/* Real-time Cosine Similarity Sandbox Results deck */}
        {searchQuery.trim() && chunks.length > 0 && (
          <div className="absolute top-3 right-3 bg-slate-900/95 backdrop-blur-md border border-slate-800 p-3 rounded-xl w-[220px] text-[10px] text-slate-350 shadow-2xl z-20">
            <div className="flex justify-between items-center mb-2 font-display border-b border-slate-800/80 pb-1">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-cyan-400" />
                <span className="font-bold text-slate-200 uppercase tracking-wider text-[8px]">Similarity Match (Local)</span>
              </div>
            </div>
            {sortedSearchMatches.length === 0 ? (
              <p className="text-slate-500 italic text-[8.5px]">No matching terms.</p>
            ) : (
              <div className="space-y-1.5 max-h-[170px] overflow-y-auto pr-1">
                {sortedSearchMatches.map(({ chunk, sim }) => {
                  const isSelected = selectedChunk?.id === chunk.id;
                  return (
                    <div 
                      key={chunk.id} 
                      onClick={() => onSelectChunk(chunk)}
                      className={`p-1.5 rounded border text-[8.5px] cursor-pointer transition-all ${
                        isSelected 
                          ? 'bg-cyan-950/45 border-cyan-500/50 text-slate-100 font-semibold shadow-inner shadow-cyan-500/5' 
                          : 'bg-[#03060c] hover:bg-[#090e18] border-slate-850/85 text-slate-450 text-slate-400'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-0.5 gap-2">
                        <span className="font-mono text-[8.2px] text-cyan-400 truncate max-w-[110px] block">{chunk.documentName}</span>
                        <span className="shrink-0 bg-cyan-500/10 text-cyan-300 font-mono px-1 rounded border border-cyan-500/20 text-[7.5px]">
                          {Math.round(sim * 100)}% Sim
                        </span>
                      </div>
                      <p className="line-clamp-1 italic text-slate-500 text-[8.2px]">
                        "{chunk.text}"
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Legend Panel */}
        {showHelper && chunks.length > 0 && (
          <div className="absolute bottom-3 left-3 bg-slate-900/90 border border-slate-850 p-2.5 rounded-xl max-w-[220px] text-[9.5px] text-slate-300 shadow-xl">
            <div className="flex justify-between items-center mb-1 font-display">
              <span className="font-bold text-slate-100">Coordinate Legend</span>
              <button onClick={() => setShowHelper(false)} className="text-slate-500 hover:text-slate-300">✕</button>
            </div>
            <div className="space-y-1.5 font-sans">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500 border border-sky-305" />
                <span>Base Fragment Coordinate</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border border-emerald-305 animate-pulse" />
                <span>Retrieved Grounding Node</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-pink-500 border border-pink-305" />
                <span>Search Vector Aligned</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Selected Chunk Metadata Inspector - Animated with Framer Motion */}
      <AnimatePresence>
        {selectedChunk && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 260, damping: 25 }}
            className="mt-3 p-3.5 bg-slate-950 border border-slate-800 rounded-xl relative z-10"
            id="vec-inspector"
          >
            <div className="flex justify-between items-start mb-2">
              <div>
                <span className="text-[9px] uppercase tracking-wider font-bold text-slate-500 font-mono block">Selected Embedding Node:</span>
                <h4 className="text-[11px] font-mono font-bold text-sky-400">{selectedChunk.id}</h4>
              </div>
              <button
                onClick={() => onSelectChunk(null)}
                className="text-[10px] text-slate-400 hover:text-slate-200 bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-md cursor-pointer"
              >
                Close
              </button>
            </div>

            <p className="text-[11px] text-slate-300 italic line-clamp-2 leading-relaxed bg-[#060912] p-2.5 rounded-lg border border-slate-900 mb-2 font-sans select-text">
              "{selectedChunk.text}"
            </p>

            <div className="grid grid-cols-2 gap-2 text-[10px] select-text">
              <div>
                <span className="text-slate-500 block font-mono">Document Weight:</span>
                <span className="font-mono text-slate-300 line-clamp-1">{selectedChunk.documentName}</span>
              </div>
              <div>
                <span className="text-slate-500 block font-mono">Axis placement:</span>
                <span className="font-mono text-slate-300">X: {selectedChunk.x}, Y: {selectedChunk.y}</span>
              </div>
            </div>

            {/* Render raw floating points */}
            <div className="mt-2.5 pt-2 border-t border-slate-900">
              <span className="text-[9px] text-slate-500 block mb-1 font-mono">Multidimensional Plot Coordinate Values:</span>
              <div className="font-mono text-[9px] bg-[#060912] p-2 rounded-lg overflow-x-auto text-slate-400 leading-none flex gap-1 h-11 items-center flex-wrap select-text">
                {selectedChunk.vector.slice(0, 10).map((val, idx) => (
                  <span key={idx} className="bg-slate-950 text-sky-450 text-sky-400 px-1 py-0.5 rounded border border-slate-900">
                    {val > 0 ? `+${val.toFixed(3)}` : val.toFixed(3)}
                  </span>
                ))}
                <span className="text-slate-600 text-[8px] font-sans">... ({selectedChunk.vector.length} dims)</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
