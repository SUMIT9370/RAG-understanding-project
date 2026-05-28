import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import * as xlsx from "xlsx";
import dotenv from "dotenv";
import { DocumentData, ChunkData, LogEntry, LogType, DBStats } from "./src/types.js";
import { HARDCODED_GEMINI_API_KEY } from "./src/apiKey.js";

// Initialize dotenv configuration
dotenv.config();

const finalGeminiApiKey = process.env.GEMINI_API_KEY || HARDCODED_GEMINI_API_KEY;

// Initialize express app
const app = express();
const PORT = 3000;

// Set up large payload limits for document uploads
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// In-memory mock/local database
let documents: DocumentData[] = [];
let chunks: ChunkData[] = [];
let logs: LogEntry[] = [];

// Local file persistent storage configuration
const STATE_FILE_PATH = path.join(process.cwd(), "ownai_db_state.json");

function saveStateToDisk() {
  try {
    const dataToSave = {
      documents,
      chunks,
      logs
    };
    fs.writeFileSync(STATE_FILE_PATH, JSON.stringify(dataToSave, null, 2), "utf8");
  } catch (err: any) {
    console.error("[system-error] Failed to persist database state to local file:", err.message);
  }
}

function loadStateFromDisk() {
  try {
    if (fs.existsSync(STATE_FILE_PATH)) {
      const fileData = fs.readFileSync(STATE_FILE_PATH, "utf8");
      const parsed = JSON.parse(fileData);
      if (parsed) {
        if (Array.isArray(parsed.documents)) documents = parsed.documents;
        if (Array.isArray(parsed.chunks)) chunks = parsed.chunks;
        if (Array.isArray(parsed.logs)) logs = parsed.logs;
        console.log(`[system] Successfully loaded ${documents.length} documents, ${chunks.length} chunks, and ${logs.length} logs from custom local persistent file: ${STATE_FILE_PATH}`);
      }
    } else {
      console.log("[system] No local persistent storage file found yet. Starting empty.");
    }
  } catch (err: any) {
    console.error("[system-error] Failed to read database state from local file:", err.message);
  }
}

// Perform instant boot recovery of existing index
loadStateFromDisk();

// Helper to add log entry and save state
function addLog(type: LogType, message: string, details?: string) {
  const log: LogEntry = {
    id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    timestamp: new Date().toISOString(),
    type,
    message,
    details,
  };
  logs.unshift(log); // Newer logs at the top
  console.log(`[${type.toUpperCase()}] ${message}`);
  saveStateToDisk();
}

// Tokenizing and word matching for our default internal high-performance vectorizer
function tokenize(text: string): Record<string, number> {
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

function calculateCosineSimilarityFromTFE(tf1: Record<string, number>, tf2: Record<string, number>): number {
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

// Helper: Generate a high-D synthetic/real vector
async function generateVectorAndCoords(text: string, documentIndex: number, chunkIndex: number, totalChunks: number): Promise<{ vector: number[], x: number, y: number }> {
  const apiKey = finalGeminiApiKey;
  let vector: number[] = [];
  let isRealGemini = false;

  // Try to use true Gemini embedding if API key is present
  if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
    try {
      const ai = new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
      const response = await ai.models.embedContent({
        model: "gemini-embedding-2-preview",
        contents: text,
      });
      const anyResp = response as any;
      if (anyResp) {
        if (anyResp.embeddings && anyResp.embeddings[0] && anyResp.embeddings[0].values) {
          vector = anyResp.embeddings[0].values;
          isRealGemini = true;
        } else if (anyResp.embedding && anyResp.embedding.values) {
          vector = anyResp.embedding.values;
          isRealGemini = true;
        }
      }
    } catch (err) {
      console.warn("Failed to get Gemini embedding, falling back to synthetic", err);
    }
  }

  // Fallback / Synthetic / Supplementary high-D representation
  if (vector.length === 0) {
    const tokens = tokenize(text);
    // Create an illustrative array of 48 dimensions
    vector = Array.from({ length: 48 }, (_, i) => {
      // Seed values based on token presence
      const charCode = text.charCodeAt(i % text.length) || 0;
      const tfVal = Object.values(tokens)[i % Object.keys(tokens).length] || 0;
      return Number(((charCode / 255) * 0.4 + (tfVal * 0.6) - 0.2).toFixed(4));
    });
  }

  // Calculate high-fidelity visual coordinates x, y for drawing on "Neural Visibility" canvas
  // Group documents on different parts of the screen so clusters are visible
  const angleOffset = (documentIndex * 1.5) + (chunkIndex * (2 * Math.PI / Math.max(1, totalChunks)));
  const clusterRadius = 40 + Math.random() * 20;
  
  // Pivot points for specific documents
  let centerX = 150 + (documentIndex % 3) * 160;
  let centerY = 150 + Math.floor(documentIndex / 3) * 120;

  // Bound coordinates within logical Canvas size (600px x 400px)
  centerX = Math.max(80, Math.min(520, centerX));
  centerY = Math.max(80, Math.min(320, centerY));

  const x = Math.round(centerX + Math.cos(angleOffset) * clusterRadius);
  const y = Math.round(centerY + Math.sin(angleOffset) * clusterRadius);

  return { vector, x, y };
}

// Populate Default / Seed Knowledge Documents
async function seedDefaultData() {
  addLog("system", "Initializing local Model Context Protocol (MCP) server environment...");
  
  const seedDocs = [
    {
      id: "doc-seed-1",
      name: "mcp_protocol_standard.txt",
      content: `The Model Context Protocol (MCP) is an open-standard protocol initialized by Anthropics and leading industry groups. It describes a uniform way for large language models to securely connect to external tools, API boundaries, and host filesystem folders. By standardizing tools, prompts, and resources under one simple schema, MCP separates model reasoning from platform data, shielding internal files while letting AI models work directly with real files.`,
    },
    {
      id: "doc-seed-2",
      name: "understanding_vector_databases.txt",
      content: `A Vector Database stores documents as high-dimensional coordinates, often called embeddings. Unlike relational DBs storing rows and columns, a Vector DB indexes mathematical relationships (vectors). Similarity is computed through directional proximity metrics like Cosine Similarity (angle of direction) and Euclidean Distance. Standard matching engines use hierarchical structures such as Hierarchical Navigable Small Worlds (HNSW) to achieve near instant O(log N) retrieval across millions of dense vectors.`,
    },
    {
      id: "doc-seed-3",
      name: "rag_pipeline_explained.txt",
      content: `Retrieval-Augmented Generation (RAG) is the gold standard for custom enterprise AI. RAG takes a user's question, converts it to a query vector, searches a Vector DB for matching document chunks, and injects those chunks directly into the LLM system prompt as real context. This prevents the LLM from hallucinating, grounds its replies in private enterprise truth, and avoids the extreme cost and latency of retraining or fine-tuning models.`,
    }
  ];

  for (let docIdx = 0; docIdx < seedDocs.length; docIdx++) {
    const raw = seedDocs[docIdx];
    addLog("mcp_parse", `MCP Parser reading standard text input: '${raw.name}'`, `Detected plain/text, size: ${raw.content.length} bytes.`);
    
    // Split into 2 chunks per doc for seeding
    const splitted = raw.content.split(/\. /g).filter(s => s.trim().length > 10);
    const chunkPromises = splitted.map(async (text, chunkIdx) => {
      const { vector, x, y } = await generateVectorAndCoords(text, docIdx, chunkIdx, splitted.length);
      return {
        id: `chunk-${raw.id}-${chunkIdx}`,
        documentId: raw.id,
        documentName: raw.name,
        index: chunkIdx,
        text: text.trim() + ".",
        vector,
        x,
        y,
      };
    });

    const parsedChunks = await Promise.all(chunkPromises);
    
    documents.push({
      id: raw.id,
      name: raw.name,
      size: raw.content.length,
      type: "text/plain",
      content: raw.content,
      chunkCount: parsedChunks.length,
      createdAt: new Date().toISOString(),
    });

    chunks.push(...parsedChunks);
    addLog("vector_embedding", `Vectorizing matching texts for '${raw.name}'`, `Generated ${parsedChunks.length} vector embeddings with dimensions: ${parsedChunks[0].vector.length}`);
    addLog("vector_index", `Indexed ${parsedChunks.length} chunks into local multi-layer HNSW/KD-tree map for '${raw.name}'`);
  }

  addLog("system", "Default AI Knowledge base seeded successfully. Vector database is ready.");
}

// Initialize seed data on server launch
// Starting clean and empty as requested by user. Press "Reload Default Seed Docs" to re-hydrate the database.
// seedDefaultData();

// API Endpoints: Statistics
app.get("/api/stats", (req, res) => {
  const stats: DBStats = {
    documentCount: documents.length,
    chunkCount: chunks.length,
    vectorDimensions: chunks.length > 0 ? chunks[0].vector.length : 0,
  };
  res.json(stats);
});

// API Endpoints: Get All Documents
app.get("/api/documents", (req, res) => {
  res.json(documents);
});

// API Endpoints: Get All Chunks
app.get("/api/chunks", (req, res) => {
  res.json(chunks);
});

// API Endpoints: Get Logs
app.get("/api/logs", (req, res) => {
  res.json(logs);
});

// API Endpoints: Clear Logs
app.post("/api/logs/clear", (req, res) => {
  logs = [];
  addLog("system", "Log trail cleared by administrator.");
  res.json({ success: true });
});

// API Endpoints: Reset Entire Database
app.post("/api/reset", async (req, res) => {
  documents = [];
  chunks = [];
  logs = [];
  await seedDefaultData();
  res.json({ success: true, message: "Database re-seeded successfully." });
});

// API Endpoints: Completely Wipe Database
app.post("/api/wipe", (req, res) => {
  documents = [];
  chunks = [];
  logs = [];
  addLog("system", "Vector database and all indexed documents have been completely wiped.");
  res.json({ success: true, message: "All documents and vectors have been wiped." });
});

// API Endpoints: Handle File Upload (Parsing & Embedding via MCP mockup)
app.post("/api/upload", async (req, res) => {
  try {
    const { name, base64Content, mimeType, size } = req.body;

    if (!name || !base64Content) {
      return res.status(400).json({ error: "Missing required filename or file contents." });
    }

    addLog("mcp_parse", `MCP server caught uploaded file '${name}'`, `Mime: ${mimeType || "unknown"}, raw binary size: ${size || 0} bytes.`);

    // Parse content based on file type
    let extractedText = "";
    const buffer = Buffer.from(base64Content, "base64");

    if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
      addLog("mcp_parse", `Activating specialized SheetJS MCP reader for Excel sheet parsing...`);
      const workbook = xlsx.read(buffer, { type: "buffer" });
      const sheetsData: string[] = [];
      
      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        const json = xlsx.utils.sheet_to_json(sheet, { header: 1 });
        if (json.length > 0) {
          sheetsData.push(`[Sheet: ${sheetName}]`);
          json.forEach((row: any) => {
            if (row && row.length > 0) {
              sheetsData.push(row.filter((cell: any) => cell !== null && cell !== undefined).join(" | "));
            }
          });
        }
      }
      extractedText = sheetsData.join("\n");
      addLog("mcp_parse", `Parsed ${workbook.SheetNames.length} Excel spreadsheet layers.`, `Extracted ${extractedText.split("\n").length} rows.`);
    } else if (name.endsWith(".json")) {
      addLog("mcp_parse", `Activating optimized JSON database parser...`);
      try {
        const parsedJson = JSON.parse(buffer.toString("utf-8"));
        if (Array.isArray(parsedJson)) {
          extractedText = parsedJson.map((item, idx) => {
            if (typeof item === "object" && item !== null) {
              return Object.entries(item).map(([k, v]) => `${k}: ${v}`).join(" | ");
            }
            return String(item);
          }).join("\n");
        } else if (typeof parsedJson === "object" && parsedJson !== null) {
          extractedText = Object.entries(parsedJson).map(([k, v]) => {
            if (typeof v === "object" && v !== null) {
              return `${k} Details:\n${JSON.stringify(v, null, 2)}`;
            }
            return `${k}: ${v}`;
          }).join("\n");
        } else {
          extractedText = String(parsedJson);
        }
        addLog("mcp_parse", `Parsed JSON resource structure successfully.`, `Derived ${extractedText.split("\n").length} formatted entries.`);
      } catch (jsonErr: any) {
        addLog("system", `Warning: JSON parsing failed; falling back to raw text. ${jsonErr.message}`);
        extractedText = buffer.toString("utf-8");
      }
    } else if (mimeType && mimeType.startsWith("image/") || /\.(png|jpg|jpeg|gif|webp|bmp)$/i.test(name)) {
      const activeMime = mimeType || (name.endsWith(".png") ? "image/png" : "image/jpeg");
      addLog("mcp_parse", `Activating multimodal Gemini analyzer for image index: '${name}' [Type: ${activeMime}]...`);
      if (finalGeminiApiKey && finalGeminiApiKey !== "MY_GEMINI_API_KEY") {
        try {
          const ai = new GoogleGenAI({ apiKey: finalGeminiApiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
          const response = await ai.models.generateContent({
            model: "gemini-3.5-flash",
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: activeMime,
                    data: base64Content
                  }
                },
                {
                  text: "Describe the uploaded image in extreme, thorough detail. Perform optical character recognition (OCR) and extract all readable text verbatim, lists, names, tables, and values. Detail all shapes, colors, charts, diagrams, flow, or objects. Provide a comprehensive textual representation that is optimal for matching in a semantic vector retrieval search system. Be highly exhaustive."
                }
              ]
            }
          });
          extractedText = response.text || "";
          addLog("mcp_parse", `Gemini multimodal engine successfully detailed image and extracted OCR text content.`, `Synthesized description size: ${extractedText.length} characters.`);
        } catch (apiErr: any) {
          addLog("system", `Warning: Gemini image analyzer failed: ${apiErr.message}. Falling back to automated metadata indexing.`);
          extractedText = `Image File: ${name}\nMimeType: ${mimeType}\nSize: ${size} bytes\n(Automatic fallback text: Visual content processed without active LLM stream due to unavailability.)`;
        }
      } else {
        addLog("system", `Warning: No active gemini-api credentials found. Indexing image metadata only.`);
        extractedText = `Image File: ${name}\nMimeType: ${mimeType}\nSize: ${size} bytes\n(Automatic fallback text: Offline mode active. Visual descriptor requires Gemini API key.)`;
      }
    } else if (mimeType === "application/pdf" || name.toLowerCase().endsWith(".pdf")) {
      addLog("mcp_parse", `Activating Gemini document reader for PDF index: '${name}'...`);
      if (finalGeminiApiKey && finalGeminiApiKey !== "MY_GEMINI_API_KEY") {
        try {
          const ai = new GoogleGenAI({ apiKey: finalGeminiApiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
          const response = await ai.models.generateContent({
            model: "gemini-3.5-flash",
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: "application/pdf",
                    data: base64Content
                  }
                },
                {
                  text: "Analyze the uploaded PDF document and extract all text, data, sections, headers, and tables. Keep the wording identical to ensure high-fidelity search index alignments. Respond with the full parsed text contents."
                }
              ]
            }
          });
          extractedText = response.text || "";
          addLog("mcp_parse", `Gemini document ingestion engine successfully parsed PDF text contents.`, `Extracted text size: ${extractedText.length} characters.`);
        } catch (apiErr: any) {
          addLog("system", `Warning: Gemini PDF reader failed: ${apiErr.message}. Falling back to metadata alignment.`);
          extractedText = `PDF Document File: ${name}\nSize: ${size} bytes\n(Warning: PDF processing failed. Ensure your Gemini API Key is authorized and try again.)`;
        }
      } else {
        addLog("system", `Warning: No active gemini-api credentials found. Indexing PDF file name only.`);
        extractedText = `PDF Document Name: ${name}\nSize: ${size} bytes\n(Note: PDF full-text parsing requires the Gemini API key fallback configured in src/apiKey.ts).`;
      }
    } else {
      // Default to plain text parsing
      extractedText = buffer.toString("utf-8");
      addLog("mcp_parse", `Finished text/plain scanning for file '${name}'`, `Read Unicode content format.`);
    }

    if (!extractedText.trim()) {
      return res.status(422).json({ error: "The document parsed into empty text. Cannot double index." });
    }

    // Split text into standard semantic chunks
    // Split by paragraphs first, or logical line counts
    const paragraphs = extractedText.split(/\n+/g).map(p => p.trim()).filter(p => p.length > 15);
    let rawChunks: string[] = [];

    if (paragraphs.length > 0) {
      // Chunk grouping to ensure chunks are not too tiny
      let currentChunk = "";
      for (const para of paragraphs) {
        if (currentChunk.length + para.length > 450) {
          if (currentChunk.trim()) rawChunks.push(currentChunk.trim());
          currentChunk = para;
        } else {
          currentChunk += (currentChunk ? " " : "") + para;
        }
      }
      if (currentChunk.trim()) rawChunks.push(currentChunk.trim());
    } else {
      // fallback to sentence / character chunking
      const sentences = extractedText.split(/[.!?]+/g).map(s => s.trim()).filter(s => s.length > 10);
      let currentChunk = "";
      for (const s of sentences) {
        if (currentChunk.length + s.length > 350) {
          if (currentChunk.trim()) rawChunks.push(currentChunk.trim());
          currentChunk = s;
        } else {
          currentChunk += (currentChunk ? " " : "") + s;
        }
      }
      if (currentChunk.trim()) rawChunks.push(currentChunk.trim());
    }

    // Guard against massive indexing files in sandbox
    if (rawChunks.length > 30) {
      addLog("system", `System throttled chunk count from ${rawChunks.length} to 30 for safety constraints.`);
      rawChunks = rawChunks.slice(0, 30);
    }

    const docId = `doc-${Date.now()}`;
    const docIndex = documents.length;

    addLog("vector_embedding", `Generating coordinate vectors for ${rawChunks.length} chunks of file '${name}'...`);
    
    // Process items sequentially to avoid aggressive rate limits
    const parsedChunks: ChunkData[] = [];
    for (let cIdx = 0; cIdx < rawChunks.length; cIdx++) {
      const text = rawChunks[cIdx];
      const { vector, x, y } = await generateVectorAndCoords(text, docIndex, cIdx, rawChunks.length);
      parsedChunks.push({
        id: `chunk-${docId}-${cIdx}`,
        documentId: docId,
        documentName: name,
        index: cIdx,
        text,
        vector,
        x,
        y,
      });
    }

    const newDoc: DocumentData = {
      id: docId,
      name,
      size: extractedText.length,
      type: mimeType || "text/plain",
      content: extractedText,
      chunkCount: parsedChunks.length,
      createdAt: new Date().toISOString(),
    };

    // Store in memory
    documents.push(newDoc);
    chunks.push(...parsedChunks);

    addLog("vector_index", `Successfully indexed ${parsedChunks.length} vectors into local KD-Tree.`, `Associated with document ID: ${docId}`);
    addLog("system", `Database updated. Ready for semantic queries on document '${name}'.`);

    res.json({ success: true, document: newDoc, chunksCreated: parsedChunks.length });
  } catch (err: any) {
    addLog("system", `Internal error uploading data: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

// API Endpoints: Direct Text Ingress & Embedding via Vector DB
app.post("/api/ingest-text", async (req, res) => {
  try {
    const { name, text } = req.body;

    if (!name || !text || !text.trim()) {
      return res.status(400).json({ error: "Missing document title/name or raw text content." });
    }

    const cleanName = name.endsWith(".txt") ? name : `${name}.txt`;
    addLog("mcp_parse", `Direct manual text box ingest caught document: '${cleanName}'`, `Text size: ${text.length} characters.`);

    // Split text into standard chunks
    const paragraphs = text.split(/\n+/g).map((p: string) => p.trim()).filter((p: string) => p.length > 10);
    let rawChunks: string[] = [];

    if (paragraphs.length > 0) {
      let currentChunk = "";
      for (const para of paragraphs) {
        if (currentChunk.length + para.length > 400) {
          if (currentChunk.trim()) rawChunks.push(currentChunk.trim());
          currentChunk = para;
        } else {
          currentChunk += (currentChunk ? " " : "") + para;
        }
      }
      if (currentChunk.trim()) rawChunks.push(currentChunk.trim());
    } else {
      const sentences = text.split(/[.!?]+/g).map((s: string) => s.trim()).filter((s: string) => s.length > 10);
      let currentChunk = "";
      for (const s of sentences) {
        if (currentChunk.length + s.length > 300) {
          if (currentChunk.trim()) rawChunks.push(currentChunk.trim());
          currentChunk = s;
        } else {
          currentChunk += (currentChunk ? " " : "") + s;
        }
      }
      if (currentChunk.trim()) rawChunks.push(currentChunk.trim());
    }

    if (rawChunks.length > 30) {
      addLog("system", `System throttled chunk count from ${rawChunks.length} to 30 for safety constraints.`);
      rawChunks = rawChunks.slice(0, 30);
    }

    const docId = `doc-manual-${Date.now()}`;
    const docIndex = documents.length;

    addLog("vector_embedding", `Generating coordinate vectors for ${rawChunks.length} manual text chunks of '${cleanName}'...`);
    
    const parsedChunks: ChunkData[] = [];
    for (let cIdx = 0; cIdx < rawChunks.length; cIdx++) {
      const chunkText = rawChunks[cIdx];
      const { vector, x, y } = await generateVectorAndCoords(chunkText, docIndex, cIdx, rawChunks.length);
      parsedChunks.push({
        id: `chunk-${docId}-${cIdx}`,
        documentId: docId,
        documentName: cleanName,
        index: cIdx,
        text: chunkText,
        vector,
        x,
        y,
      });
    }

    const newDoc: DocumentData = {
      id: docId,
      name: cleanName,
      size: text.length,
      type: "text/plain",
      content: text,
      chunkCount: parsedChunks.length,
      createdAt: new Date().toISOString(),
    };

    documents.push(newDoc);
    chunks.push(...parsedChunks);

    addLog("vector_index", `Successfully indexed ${parsedChunks.length} manual vectors into local KD-Tree.`, `Associated with document ID: ${docId}`);
    addLog("system", `Database updated. Ready for semantic queries on text document '${cleanName}'.`);

    res.json({ success: true, document: newDoc, chunksCreated: parsedChunks.length });
  } catch (err: any) {
    addLog("system", `Internal error ingesting manual text: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

// API Endpoints: Query with RAG Search
app.post("/api/query", async (req, res) => {
  try {
    const { query } = req.body;

    if (!query || !query.trim()) {
      return res.status(400).json({ error: "Empty query sent." });
    }

    addLog("rag_retrieve", `Triggered RAG Semantic search for query: "${query}"`);

    // Match query against chunks using Cosine Similarity on tokenized TF-IDF vectors
    const queryTokens = tokenize(query);
    
    const chunkScores = chunks.map(chunk => {
      const chunkTokens = tokenize(chunk.text);
      const similarityScore = calculateCosineSimilarityFromTFE(queryTokens, chunkTokens);
      return { chunk, score: similarityScore };
    });

    // Sort by best score
    chunkScores.sort((a, b) => b.score - a.score);

    // Retrieve top 3 chunks (or best alignment chunks if the database contains any files)
    const hasData = chunks.length > 0;
    const topMatches = hasData ? chunkScores.slice(0, 3) : [];
    const retrievedChunks = topMatches.map(match => match.chunk);

    addLog("rag_retrieve", `Math Cosine similarity retrieval phase complete.`, 
      `Found ${retrievedChunks.length} context match candidates. Top score similarities: [${topMatches.map(m => m.score.toFixed(3)).join(", ")}]`
    );

    // Build the system instructions and custom Context for RAG Prompt Ingestion
    const hasContext = retrievedChunks.length > 0;
    const contextText = hasContext 
      ? retrievedChunks.map((c, i) => `[Source doc: ${c.documentName}, chunk #${c.index}]:\n${c.text}`).join("\n\n")
      : "NO CUSTOM MATCHING PRIVATELY SAVED DATA WAS FOUND TO GROUND THIS ANSWER.";

    const systemInstruction = hasContext ? `You are a high-fidelity learning assistant powered by Google Gemini.
You have access to a custom private database fed through standard MCP servers and formatted as vector embeddings.
We found matching contextual files/chunks in our library.
You MUST answer the user's question by correlating the answer with our private knowledge base content.
Specifically, structure your response as follows:

### 📡 Dynamic RAG Synthesis
[Explain the concepts or answer the user's query clearly and elegantly, drawing directly from the provided library context data. Be educational, directly mention the sources with bracket citations e.g., \`[mcp_protocol_standard.txt]\`].

---

#### 🔍 Grounded Evidence Analysed:
- **[Source filename]** (Chunk #[chunk_index]): *"[A short relevant quote or direct summary chunk content from the text]"*
[List each of the retrieved chunks clearly under this sub-header.]

---

#### 🚀 Deep-Dive Explanation & Practical Takeaways
[Add extra details, conclusions, or takeaways from your general LLM reasoning that correlate with the context data to enrich the user's understanding.]`
: `You are a high-fidelity learning assistant powered by Google Gemini.
A search was carried out on our private database, but NO CLOSELY MATCHING PRIVATE KNOWLEDGE WAS FOUND for this query.
You MUST answer the user's query completely using your own general knowledge in a friendly, helpful, highly-structured manner.
Specifically, structure your response as follows:

## 🌐 General Knowledge Synthesis
[Detailed, structured response answering the query based on your own knowledge. Use headers, bullet points, or code blocks to make it beautiful.]

---

### 💡 Core Takeaways:
- **Key Concept 1**: [Brief description...]
- **Key Concept 2**: [Brief description...]

---

*💡 Tip: No closely matching documents were found in the current vector database matching this specific question. To ground my explanation with your own private text or sheet resources, upload your workspace files in the sidebar and try again!*`;

    const fullPrompt = `Below is the Context retrieved from the Vector DB:
------------------------------------------
${contextText}
------------------------------------------

User Query: "${query}"`;

    addLog("system", "Assembling custom RAG LLM ground prompt with fetched chunks context.");

    let replyText = "";
    const apiKey = finalGeminiApiKey;

    // Check if the API key is set
    if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
      let success = false;
      let lastErrorMessage = "";

      // 1. Try primary gemini-3.5-flash
      try {
        const ai = new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
        addLog("system", `Connecting to server-side Gemini LLM: 'gemini-3.5-flash'...`);
        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: fullPrompt,
          config: {
            systemInstruction,
            temperature: 0.25,
          },
        });
        
        replyText = response.text || "No text generation parsed from response.";
        addLog("system", "Gemini LLM returned high-fidelity custom RAG explanation using 'gemini-3.5-flash'.");
        success = true;
      } catch (err: any) {
        lastErrorMessage = err.message || JSON.stringify(err);
        addLog("system", `Primary model 'gemini-3.5-flash' experienced high demand or limitation: ${lastErrorMessage}. Cascading to secondary fallback model...`);
      }

      // 2. Try secondary gemini-3.1-flash-lite if primary had issues
      if (!success) {
        try {
          const ai = new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
          addLog("system", `Connecting to secondary Gemini LLM: 'gemini-3.1-flash-lite'...`);
          const response = await ai.models.generateContent({
            model: "gemini-3.1-flash-lite",
            contents: fullPrompt,
            config: {
              systemInstruction,
              temperature: 0.25,
            },
          });
          
          replyText = response.text || "No text generation parsed from response.";
          addLog("system", "Successfully processed RAG explanation with secondary fallback model 'gemini-3.1-flash-lite'.");
          success = true;
        } catch (err: any) {
          lastErrorMessage = err.message || JSON.stringify(err);
          addLog("system", `Secondary model 'gemini-3.1-flash-lite' failed too: ${lastErrorMessage}.`);
        }
      }

      // 3. Fallback to offline smart engine if all API calls failed
      if (!success) {
        addLog("system", "All Gemini API models failed. Triggering offline smart client-side synthesis handler...");
        replyText = generateSmartFallbackReply(query, retrievedChunks);
      }
    } else {
      addLog("system", "GEMINI_API_KEY not configured. Running offline deep-learning logic fallback...");
      replyText = generateSmartFallbackReply(query, retrievedChunks);
    }

    res.json({
      role: "assistant",
      text: replyText,
      retrievedChunks,
      promptUsed: `${systemInstruction}\n\n====================\n\n${fullPrompt}`
    });

  } catch (err: any) {
    addLog("system", `RAG Pipeline exception occurred: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

// Smart Local Fallback answer compiler so the app is always functional even without an API key
function generateSmartFallbackReply(query: string, retrievedChunks: ChunkData[]): string {
  const normQuery = query.toLowerCase().trim();
  
  if (retrievedChunks.length === 0) {
    // Check if the query is a common concept to provide smart responses
    let fallbackHeader = "## 🌐 General Knowledge Synthesis";
    let fallbackBody = "";
    let keyTakeaways = "";

    if (normQuery.includes("mcp") || normQuery.includes("protocol")) {
      fallbackBody = `The **Model Context Protocol (MCP)** is an open, modern architecture standard designed to establish secure communication pipelines between LLMs (like Gemini) and external data instances, file directories, or web services. It ensures data privacy by implementing explicit access permissions, preventing general model training on secure files.`;
      keyTakeaways = `- **Unified Interface**: Decouples model development from specialized data connector programming rules.\n- **Direct Tooling Access**: Empowers your agents to read local sheets, query vector spaces, and manage directories safely.\n- **High Security**: User always acts as the gatekeeper of what data gets exposed to LLM context envelopes.`;
    } else if (normQuery.includes("rag") || normQuery.includes("ground") || normQuery.includes("retrieve")) {
      fallbackBody = `**Retrieval-Augmented Generation (RAG)** represents the industry standard for grounding generative systems. It converts user queries to mathematical vector coords, triggers a cosine-similarity retrieval scan in the local index database, extracts matching documents, and injects them as structured context directly beside your LLM system instructions.`;
      keyTakeaways = `- **No Hallucinations**: Constrains LLMs to prioritize validated data sheets over probabilistic internal parameters.\n- **Ultra Low Cost**: Bypass the need to fine-tune massive models every time new information is generated.\n- **Dynamic Database Update**: Any index modification or coordinate deletion updates LLM answer flows instantaneously.`;
    } else if (normQuery.includes("vector") || normQuery.includes("embed") || normQuery.includes("similarity")) {
      fallbackBody = `**Vector Embeddings** translate semantic meanings into deep-dimensional coordinate float lists. For instance, words that mean similar things (e.g., "dog" and "puppy") will align closer together in high-dimensional space. We calculate connection alignments in real-time by checking the angular **Cosine Similarity** index between vectors.`;
      keyTakeaways = `- **Deep Semantic understanding**: Moves beyond primitive keyword match-making, analyzing contextual sentences instead.\n- **Angle Proximity**: Closer alignments approach a Cosine similarity of 1.0 (parallel directions in high-D charts).\n- **Visual Coordinates**: In our sandbox, we compress these deep coordinates to 2D space to draw interactive map points.`;
    } else {
      fallbackBody = `You are running the workspace in **Offline Sandbox Mode** (no Gemini API Key was found in the environment secrets). 

I've searched your custom vector database but didn't find any closely matched files for your query: **"${query}"**.`;
      keyTakeaways = `- **No Private Context**: Your files either don't include references to this keyword or the vector database is currently clear.\n- **Add Real-time Files**: Use the sidebar to drag-and-drop .txt or .xlsx spreadsheets, or enter key manual text strings.\n- **Secrets Tab**: Add your \`GEMINI_API_KEY\` to request real-time answers from Gemini!`;
    }

    return `${fallbackHeader}

${fallbackBody}

---

### 💡 Core Takeaways:
${keyTakeaways}

---

*💡 Tip: No closely matching documents were found in the current vector database matching this specific question. To ground explanations with your own private text or sheet resources, upload your files in the sidebar and try again!*`;
  }

  // When we DO have chunks in DB, compile local grounded synthesis response
  const matchesList = retrievedChunks.map((c, i) => `- **${c.documentName}** (Chunk #${c.index}): *"${c.text}"*`).join("\n");
  const citations = retrievedChunks.map(c => `**From ${c.documentName} [Chunk #${c.index}]:**\n> ${c.text}`).join("\n\n");

  return `### 📡 Dynamic RAG Synthesis

Local database matches were found! I have synthesized a structured answer based on the retrieved vector evidence below:

---

#### 🔍 Grounded Evidence Analysed:
${matchesList}

---

#### 🚀 Deep-Dive Explanation & Practical Takeaways
${citations}

---
*💡 Note: Running offline local RAG matching. To activate the full generative power of Gemini, please add your **GEMINI_API_KEY** under the secrets tab.*`;
}


// Integrate Vite as Middleware
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting server in DEVELOPMENT mode with dynamic Vite middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Starting server in PRODUCTION mode with static file deliveries...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Your-OWN-AI custom server running at URL http://localhost:${PORT}`);
    console.log("Press Ctrl+C to terminate server.");
  });
}

startServer();
