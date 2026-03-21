# CLAUDE.md — Applied GenAI Voice Shopping Assistant

This file provides guidance for AI assistants working in this repository.

---

## Project Overview

A full-stack voice-powered e-commerce assistant. Users speak product queries, the backend processes them through a multi-agent LangGraph pipeline (intent routing → retrieval planning → hybrid RAG/web retrieval → answer generation), and the frontend plays back TTS audio responses with product results.

---

## Repository Structure

```
applied_genai_final_frontend/
├── src/                           # React/TypeScript frontend
│   ├── ShopifyVoiceAssistant.tsx  # Main voice UI component (897 lines)
│   ├── App.tsx                    # Root component (wraps CartProvider)
│   ├── main.tsx                   # Entry point
│   ├── context/
│   │   └── CartContext.tsx        # Global cart state (Context API + localStorage)
│   ├── components/
│   │   └── ShoppingCart.tsx       # Cart drawer UI
│   ├── types/
│   │   └── cart.ts                # TypeScript interfaces: Product, CartItem, CartContextType
│   └── styles/
│       └── ShoppingCart.css       # Cart component styles
│
├── graph/                         # LangGraph backend pipeline
│   ├── graph.py                   # Graph assembly and compilation
│   ├── state.py                   # GraphState TypedDict
│   ├── nodes.py                   # All 6 node implementations
│   ├── strategies.py              # Conditional routing logic
│   ├── router/                    # Intent classification (task, constraints, safety)
│   ├── planner/                   # Retrieval strategy planning
│   ├── retriever/                 # RAG (Chroma) + web retrieval
│   ├── answerer/                  # Answer generation with citations
│   └── models/llm.py              # Qwen 2.5 1.5B singleton (MPS/CPU)
│
├── voice/                         # FastAPI voice endpoints
│   ├── api.py                     # REST endpoints: /tts/synthesize, /api/asr, /api/query-with-tts
│   └── tts.py                     # OpenAI TTS with chunking
│
├── scripts/                       # Data ingestion utilities
│   ├── extract_metadata.py
│   └── index_data.py              # Indexes amazon_enriched.parquet into Chroma
│
├── tests/                         # Pytest suite
│   ├── test_router.py
│   ├── test_planner.py
│   ├── test_retriever.py
│   ├── test_answerer.py
│   └── test_planner_flow.py       # Integration tests
│
├── data/
│   └── amazon_enriched.parquet    # Product dataset
├── chroma_db/                     # Persisted Chroma vector store
├── handoff_notes/                 # Team handoff docs
├── requirements.txt               # Python dependencies
├── package.json                   # Node dependencies
├── vite.config.ts                 # Vite build config
├── vercel.json                    # SPA routing (all → index.html)
└── FRONTEND_ENV_EXAMPLE           # Template for .env vars
```

---

## Tech Stack

### Frontend
| Layer | Technology |
|-------|-----------|
| Framework | React 19.2 |
| Language | TypeScript 5.9 (strict) |
| Build tool | Vite 7 (rolldown) |
| State | React Context API |
| Icons | Lucide React |
| Styling | Plain CSS (no CSS framework) |
| Browser APIs | MediaRecorder, AudioContext, SpeechRecognition, Web Audio API |

### Backend
| Layer | Technology |
|-------|-----------|
| Orchestration | LangGraph 0.2+ |
| LLM framework | LangChain 0.3+ (OpenAI, Anthropic, HuggingFace adapters) |
| Local LLM | Qwen 2.5 1.5B (MPS/CPU via HuggingFace) |
| Vector DB | Chroma (embedded, persisted in `chroma_db/`) |
| Web API | FastAPI + Uvicorn |
| ASR | OpenAI Whisper |
| TTS | OpenAI TTS API |
| Data | Pandas + PyArrow (parquet) |
| Testing | Pytest |

---

## Development Workflows

### Frontend

```bash
# Install dependencies
npm install

# Start dev server (http://localhost:5173)
npm run dev

# Type-check and build for production → dist/
npm run build

# Preview production build
npm run preview

# Lint
npm run lint
```

**Environment variable:** Create a `.env` file (see `FRONTEND_ENV_EXAMPLE`):
```
VITE_API_URL=http://localhost:8000
```
All Vite env vars must be prefixed with `VITE_`.

### Backend

```bash
# Install Python dependencies
pip install -r requirements.txt

# Start FastAPI server (port 8000)
uvicorn voice.api:app --reload --port 8000
# or
bash start_api.sh

# Run all tests
pytest tests/ -v

# Index product data into Chroma
python scripts/index_data.py
```

---

## Key Conventions

### TypeScript / Frontend

- **Strict TypeScript** — all interfaces are in `src/types/cart.ts`; do not use `any`
- **Context pattern** — cart state lives in `CartContext`; components consume it via `useCart()` hook
- **No CSS framework** — use plain CSS files (co-located with component or in `src/styles/`)
- **Environment access** — always use `import.meta.env.VITE_*` for runtime config; never hardcode URLs
- **React 19 patterns** — use function components and hooks; no class components

### Python / Backend

- **LangGraph state** — all inter-node data passes through `GraphState` (defined in `graph/state.py`); do not use global variables
- **Singleton LLM** — `graph/models/llm.py` manages the model instance; import and reuse, never reinstantiate in node code
- **Node structure** — each node must accept `GraphState` and return a partial dict updating only its output keys
- **Pydantic parsers** — each submodule (`router/`, `planner/`, `answerer/`) has a `parser.py` with Pydantic output schemas; use these for structured LLM output
- **Error resilience** — every node must have a try/except fallback that returns a safe default so the graph does not crash

### API Integration

Frontend calls these FastAPI endpoints:

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/tts/synthesize` | POST | Text → speech audio |
| `/api/asr` | POST (multipart) | Audio file → transcript |
| `/api/query-with-tts` | POST | Full pipeline: query → answer + audio |
| `/query` | POST | Query pipeline without TTS |

Request/response shapes are defined in `voice/api.py`.

---

## Data Flow

```
User speaks
  ↓ MediaRecorder captures audio
Frontend sends audio → POST /api/asr (OpenAI Whisper)
  ↓ transcript
Frontend sends transcript → POST /api/query-with-tts
  ↓
  LangGraph pipeline:
    router_node      → task, constraints, safety_flags
    planner_node     → retrieval strategy
    [routing]
      rag_retriever_node        (Chroma vector search)
      web_retriever_node        (web search)
      hybrid_retriever_node     (both)
    answerer_node    → answer text + citations
  ↓
  TTS synthesize answer text → audio URL
  ↓
Frontend plays audio + renders product cards
```

---

## LangGraph Pipeline Detail

### GraphState keys

```python
class GraphState(TypedDict):
    query: str            # Raw user query
    task: str             # Classified task type (router)
    constraints: dict     # Filters: price, brand, category (router)
    safety_flags: List[str]  # Content safety issues (router)
    plan: dict            # Retrieval strategy (planner)
    retrieved_docs: List[dict]  # Product docs from retriever
    answer: str           # Final natural language answer (answerer)
    citations: List[str]  # Product citations (answerer)
    step_log: List[dict]  # Execution trace (accumulated by all nodes)
```

### Adding a new node

1. Implement the node function in `graph/nodes.py` with signature `(state: GraphState) -> dict`
2. Register it in `graph/graph.py` with `graph.add_node(name, function)`
3. Wire edges with `graph.add_edge()` or `graph.add_conditional_edges()`
4. Add routing logic to `graph/strategies.py` if conditional

---

## Cart State Management

`CartContext` (in `src/context/CartContext.tsx`) provides:
- `cart: CartItem[]`
- `addToCart(product: Product): void`
- `removeFromCart(id: string): void`
- `updateQuantity(id: string, qty: number): void`
- `clearCart(): void`

Cart is persisted to `localStorage` under the key `'shopping_cart'`. Wrap components that need cart access inside `<CartProvider>` (already done in `App.tsx`).

---

## Testing

```bash
# Run full test suite
pytest tests/ -v

# Run specific module tests
pytest tests/test_router.py -v
pytest tests/test_planner.py -v
```

Tests mock LLM calls to avoid needing a live model. When adding new nodes or changing node signatures, add corresponding tests in `tests/`.

---

## Deployment

### Frontend (Vercel)
- `vercel.json` rewrites all paths to `index.html` for SPA routing
- Set `VITE_API_URL` in Vercel project environment settings
- Build command: `npm run build`; output directory: `dist`

### Backend (Uvicorn / Docker)
- Entry point: `voice.api:app`
- Requires `OPENAI_API_KEY` environment variable for TTS and Whisper
- Chroma DB is file-based (`chroma_db/`); mount as a volume in production
- Product data is loaded from `data/amazon_enriched.parquet` at index time

---

## Common Pitfalls

- **Do not import the LLM directly** in node files; always use the singleton from `graph/models/llm.py`
- **Do not use `import.meta.env` in Node context** (e.g., vite.config.ts); only use in browser-side `src/` code
- **Audio blob handling** — `MediaRecorder` output format varies by browser; the frontend normalizes to `audio/webm` before sending to the ASR endpoint
- **Chroma collection name** — must match between `scripts/index_data.py` and `graph/retriever/rag.py`; currently `"products"`
- **MPS device** — the local Qwen model uses Apple MPS when available; on Linux/Windows it falls back to CPU automatically

---

## File Ownership / Team Responsibilities

| Area | Files |
|------|-------|
| Core pipeline / router / planner | `graph/router/`, `graph/planner/`, `graph/nodes.py`, `graph/graph.py` |
| RAG retrieval | `graph/retriever/rag.py`, `scripts/index_data.py`, `chroma_db/` |
| Web retrieval | `graph/retriever/web.py` |
| Voice / TTS / ASR | `voice/tts.py`, `voice/api.py` |
| Frontend UI | `src/` |
