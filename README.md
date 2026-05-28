# OwnAI.core — Neural Vector Space RAG & MCP Sandbox

An interactive, high-fidelity sandbox visualizer built with **React, TypeScript, Express, and Vite**. This application models a full-stack Retrieval-Augmented Generation (RAG) and Model Context Protocol (MCP) data parsing pipeline. It lets users upload files (including Excel spreadsheets and raw text facts), generates dimensional coordinate vector embeddings, plots them live on a custom 2D SVG interactive canvas, and uses Cosine Similarity similarity indexes to feed grounded context directly into the Google Gemini LLM reasoning loop.

---

## 🌌 Visual Design & Concept
OwnAI Workspace uses a sleek, high-contrast **slate-colored dark visual theme** combining ambient radial background aura glows, clean monospace metadata styling, and micro-interactions.
- **Inter** is paired for human-readable layout elements and buttons.
- **JetBrains Mono** is used for vectors, telemetry logs, payload streams, and coordinate numbers.
- **Purified layout structures**: The application fits completely into a desktop high-density layout where all modules (Library, 2D Neural Viewer, Conversational Engine, Auditing Trail) are visible and synchronizing simultaneously.

---

## 🛠️ Tech Stack & Key Modules
1. **Frontend**: React 19, TypeScript, Tailwind CSS, Framer Motion (for physics-like elastic layout entrance/exit animations), and Lucide React.
2. **Backend**: Express, Node.js, TSX (runtime), Esbuild (production bundle step).
3. **Data Parsers**: SheetJS (`xlsx`) for Excel workbook cells indexing.
4. **Al Matching Engine**: Cosine Similarity vector mapping computed through Term Frequency (TF-IDF) tokenize vectors as a supplementary high-performance local vector search.
5. **LLM Cognitive Layer**: `@google/genai` TypeScript SDK referencing `gemini-3.5-flash` for high-quality structured answers grounded by RAG results. Includes smart local fallback compile routines if the API key is not yet set.

---

## 📁 Project Structure Walkthrough

```bash
├── package.json               # Managing dependencies, build scripts (vite & esbuild bundle combinations)
├── tsconfig.json              # TypeScript compilation specifications
├── server.ts                  # Main Express Server entry. Hosts parsing, vectorizing, and similarity routes
├── vite.config.ts             # Tailwind, React plugin pipeline config
├── .env.example               # Secret declarations (e.g. GEMINI_API_KEY)
├── src/
│   ├── main.tsx               # Frontend bootstrap
│   ├── index.css              # Typography pairings and Tailwind injection points
│   ├── types.ts               # Shared robust TS interface contracts
│   ├── App.tsx                # Context aggregator, polling listeners, handles action state cascades
│   └── components/
│       ├── Sidebar.tsx        # File drag drop deck & custom text box manual inject forms
│       ├── NeuralVisibility.tsx # Interactive 2D SVG canvas displaying spatial nodes and similarity lines
│       ├── ChatQueries.tsx    # Question panel. Showcases prompt debuggers and grounding documents tabs
│       ├── DataFeededLogs.tsx # Audit ledger displaying server-side RAG diagnostics and parsing steps
│       └── EducationalInfo.tsx # Concept-by-concept tutorial cards introducing RAG, MCP, and Vector plots
```

---

## 🔌 Robust Backend API Interfaces (`server.ts`)

The project supports the following real-time REST API endpoints:

| Method | Route | Description | Payload Schema |
| :--- | :--- | :--- | :--- |
| **GET** | `/api/stats` | Fetches counts for documents, vectors, and dimensions. | `{ documentCount: number, chunkCount: number, vectorDimensions: number }` |
| **GET** | `/api/documents` | Lists all parsed documents in memory metadata. | `DocumentData[]` |
| **GET** | `/api/chunks` | Returns coordinate dimensions of all chunks. | `ChunkData[]` |
| **GET** | `/api/logs` | Obtains full telemetry action trails for auditing. | `LogEntry[]` |
| **POST** | `/api/logs/clear` | Clears telemetry logger collection. | `None` -> `{ success: true }` |
| **POST** | `/api/reset` | Purges DB and re-populates with standard seed files. | `None` -> `{ success: true }` |
| **POST** | `/api/wipe` | Purges entire vector database to a blank-canvas state. | `None` -> `{ success: true }` |
| **POST** | `/api/upload` | Base64 file parser (SheetJS layer + MCP text tokenizer). | `{ name: string, base64Content: string, mimeType: string, size: number }` |
| **POST** | `/api/ingest-text` | Inline plain text document writer & encoder. | `{ name: string, text: string }` |
| **POST** | `/api/query` | Complete RAG search & Gemini reasoning answering loop. | `{ query: string }` |

---

## 🧮 How Cognitive Similarity & Embeddings Work

### 1. High-Performance Tokenizer & Matching
- When a text document is parsed or manually typed, it gets tokenized through an internal alphanumeric tokenizer. Standard stop-words (e.g., `"the"`, `"and"`, `"with"`) are filtered representation.
- In-memory Term Frequency vectors are created.
- When you perform inquiries in the chat box, the server tokenizes your query, calculates the **Cosine Similarity** against every chunk in memory:
$$\text{Similarity}(\mathbf{A}, \mathbf{B}) = \frac{\mathbf{A} \cdot \mathbf{B}}{\|\mathbf{A}\| \|\mathbf{B}\|}$$
- The top 3 matching chunks scoring $> 0.05$ are fetched and treated as physical grounding evidence.

### 2. Embedded Coordinates Fallback Flowchart
- **Primary Embedded Values**: If a server-side `GEMINI_API_KEY` exists, the system automatically uses the true `gemini-embedding-2-preview` model via the official `@google/genai` model constructor to extract high-dimensional values.
- **Fallback / Sandbox Values**: If no API key is specified, the server instantly executes a high-fidelity synthetic vectorization based on character codes and token densities, outputting a 48-dimensional float representation.
- **Layout Math**: Chunks are spatial-bounded inside a $600\text{px} \times 400\text{px}$ canvas. Different documents have distinct orbital seed hubs so semantic clusters are beautifully recognizable to the naked eye.

---

## 🚀 Local Installation & Running Guide

Ensure you have **Node.js (v18 or higher)** installed.

### 1. Download and Decompress
Unzip or clone the repository to your workspace folder.

### 2. Install Dependencies
Open your terminal inside the root workspace folder and run:
```bash
npm install
```

### 3. Setup Environment Variables
By default, the application runs fully offline using synthetic embedding fallbacks. To connect with live Gemini models:
1. Create a `.env` file in the root workspace (copied from `.env.example`).
2. Add your Google API Key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

### 4. Boot Dev Server
To launch the Hot-Module-Replacement server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your web browser.

### 5. Production Compilation
To bundle the frontend with Vite and pre-compile the Express TS server into a single optimized server bundle using esbuild:
```bash
npm run build
npm run start
```

---

## 🧪 Comprehensive Interactive Testing Walkthrough

Follow these steps to check every capability, endpoint and button:

### Step 1: Initialize Database
- When you first load the workspace, the database metrics displays **0 Files, 0 Chunks, 0 Dimensions**.
- Click the **"Reload Seed Docs"** button in the header (or sidebar).
- Validate the status: Notice the live metrics update. The database should hydrate to **3 Files, 6 Chunks, and 48 dimensions** (synthetic) or **1536 dimensions** (if using true Gemini embeds).
- Check the **"RAG Activity Trail"** telemetry panel on the right. Expand the logs to audit how the MCP parser split paragraphs and vectorized texts.

### Step 2: Upload Files
- Drag and drop a raw text file (.txt) or sheet spreadsheet (.xlsx) into the **"Drag or Click to Index File"** area. Or click to select a file locally.
- Watch the upload progress alert. Verify that the file displays inside the **"Indexed Resources"** deck, its clusters appear on the interactive 2D canvas, and metrics update instantly.

### Step 3: Insert Fact Entries Manual
- In the sidebar **"2. Ingest custom text facts"** card:
  - Enter name: `project_directives`
  - Write text: *`Directive 101 specifies that all human UI modules must be colored in dark neon styles to maximize eye safety.`*
- Click **"Index Inline Text"**.
- Audit the new node appearing in pink/sky color on the **"Neural Vector Space"** view.

### Step 4: Interact with 2D Neural Elements
- Hover over any circle in the canvas to see the document name and text snippet.
- Click a circle grid node. The **"Selected Embedding Node Inspector"** slides up inside the interactive map, exposing coordinates, file source, and the actual raw embedding dimensional float values.
- Zoom in and out of the vector map using the **`+` / `-` navigation zoom buttons** at the top right of the canvas.

### Step 5: Test Semantic Chat Queries
- Type a logical question related to your text:
  **"What specifies dark neon styling components?"** or **"Explain MCP guidelines"**.
- Click Send.
- Observe:
  1. Pink **"📡 ALIGNED VECTOR"** target coordinate bubble emerges on the 2D SVG canvas.
  2. Dotted pink radar lines stretch out from the User Alignment Vector towards the nearest green retrieved grounding nodes, illustrating Cosine calculation.
  3. The Chat card returns response from Gemini (or smart fallback answer) grounded directly on retrieved chunks.
  4. Toggle between the tabs: **"⭐ AI Answer"** (the explanation), **"🔍 Grounding"** (retrieved segments with match scores), and **"✏️ Prompt Context"** (the exact raw grounding instruction matrix injected into the Google GenAI interface).

### Step 6: Test Admin Reset and Wipes
- Click **"Clear Log Trail"** to empty the live audit console.
- Click **"Purge Database Completely"**. Confirm the prompt popup. Verify that all canvas nodes, chats, indexed logs, and resources are erased, completing a clean database wipe.
- Click **"Reload Seed Docs"** to start fresh at any time!
