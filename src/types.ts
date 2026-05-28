export interface DocumentData {
  id: string;
  name: string;
  size: number;
  type: string;
  content: string;
  chunkCount: number;
  createdAt: string;
}

export interface ChunkData {
  id: string;
  documentId: string;
  documentName: string;
  index: number;
  text: string;
  vector: number[]; // e.g. 3D coordinates or projected embedding values
  x: number;       // Visual node custom layout X coordinate
  y: number;       // Visual node custom layout Y coordinate
}

export type LogType = 'mcp_parse' | 'vector_embedding' | 'vector_index' | 'rag_retrieve' | 'system';

export interface LogEntry {
  id: string;
  timestamp: string;
  type: LogType;
  message: string;
  details?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  retrievedChunks?: ChunkData[];
  promptUsed?: string;
}

export interface DBStats {
  documentCount: number;
  chunkCount: number;
  vectorDimensions: number;
}
