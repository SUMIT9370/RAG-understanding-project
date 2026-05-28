import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Layers, Database, Compass, HelpCircle, ChevronLeft, ChevronRight } from 'lucide-react';

interface Concept {
  index: number;
  title: string;
  icon: React.ReactNode;
  subtitle: string;
  description: string;
  colorClass: string;
}

export default function EducationalInfo() {
  const [activeStep, setActiveStep] = useState<number>(0);

  const concepts: Concept[] = [
    {
      index: 1,
      title: "MCP Server Layer",
      icon: <Layers className="w-4 h-4 text-sky-400" />,
      subtitle: "Model Context Standard",
      description: "Acts as a standardized data wrapper. Instead of custom hard-coded connectors for every document format, the MCP protocol parses text files and spreadsheets, formats metadata uniformly, and securely passes clean files to downstream engines.",
      colorClass: "text-sky-400 border-sky-400/20"
    },
    {
      index: 2,
      title: "Vector Database",
      icon: <Database className="w-4 h-4 text-indigo-400" />,
      subtitle: "Semantic Multidimensional Plots",
      description: "Receives text chunks and calculates coordinate clusters representing semantic meanings. Using alignment metrics like Cosine Similarity, the database queries text mathematically rather than by strict keyword matches.",
      colorClass: "text-indigo-400 border-indigo-400/20"
    },
    {
      index: 3,
      title: "RAG Retrieval",
      icon: <Compass className="w-4 h-4 text-emerald-400" />,
      subtitle: "Context Splicing Pipeline",
      description: "Intercepts user queries to pull the most similar document coordinates. These matching chunks are loaded as custom historical truths directly into the Google Gemini LLM prompt to compute grounded, verifiable responses.",
      colorClass: "text-emerald-400 border-emerald-400/20"
    }
  ];

  // Auto rotate concepts every 8 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveStep(prev => (prev + 1) % concepts.length);
    }, 8000);
    return () => clearInterval(timer);
  }, []);

  const handleNext = () => {
    setActiveStep(prev => (prev + 1) % concepts.length);
  };

  const handlePrev = () => {
    setActiveStep(prev => (prev - 1 + concepts.length) % concepts.length);
  };

  const current = concepts[activeStep];

  return (
    <div id="educational-panel" className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col h-full text-slate-100 shadow-2xl relative overflow-hidden select-none">
      
      {/* Background ambient lighting */}
      <div className="absolute -right-16 -bottom-16 w-32 h-32 bg-sky-500/5 rounded-full blur-2xl" />

      {/* Header with quick navigation controls */}
      <div className="flex items-center justify-between mb-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20">
            <HelpCircle className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display font-semibold tracking-tight text-white text-xs leading-none">Concept Explanations</h2>
            <span className="text-[9px] font-mono text-slate-500">MERN RAG Pipeline Explained</span>
          </div>
        </div>

        {/* Action button controls */}
        <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-850">
          <button
            onClick={handlePrev}
            className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
            title="Previous Concept"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-[9px] font-mono text-slate-500 px-1">
            {current.index} / {concepts.length}
          </span>
          <button
            onClick={handleNext}
            className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
            title="Next Concept"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Active Carousel slide with framer-motion key animations */}
      <div className="flex-1 min-h-0 relative flex items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.index}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="w-full h-full flex flex-col gap-1 text-[11px] leading-tight"
          >
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold mt-1 shrink-0">
              {current.icon}
              <span className={current.colorClass}>{current.title}</span>
              <span className="text-slate-600">•</span>
              <span className="text-slate-500 font-normal font-sans text-[8.5px]">{current.subtitle}</span>
            </div>
            
            <p className="text-[10px] text-slate-400 leading-normal font-sans overflow-y-auto max-h-[85px] pr-1 py-1">
              {current.description}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Pagination bullets at the footer */}
      <div className="flex items-center justify-center gap-1.5 mt-1.5 shrink-0">
        {concepts.map((_, idx) => (
          <button
            key={idx}
            onClick={() => setActiveStep(idx)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              idx === activeStep ? 'w-4 bg-sky-400' : 'w-1.5 bg-slate-800 hover:bg-slate-700'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
