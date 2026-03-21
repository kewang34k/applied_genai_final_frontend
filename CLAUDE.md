# CLAUDE.md — Applied GenAI Final Frontend

This file provides context for AI assistants working on this codebase.

---

## Project Overview

A full-stack **agentic voice shopping assistant** that combines:
- **React 19 + TypeScript frontend** — voice UI with shopping cart
- **LangGraph backend pipeline** — multi-step AI orchestration (Router → Planner → Retriever → Answerer)
- **FastAPI REST API** — bridges frontend and AI pipeline
- **OpenAI integrations** — LLM, Whisper (STT), TTS + ChromaDB for vector search

Users speak a query, the backend classifies intent, plans retrieval strategy, fetches product data (from a local vector DB and/or the web), generates a natural language answer, and returns TTS audio to the frontend.

---

## Repository Structure

```
applied_genai_final_frontend/
├── src/                          # React/TypeScript frontend
│   ├── main.tsx                  # Entry point
│   ├── App.tsx                   # Root component — wraps ShopifyVoiceAssistant + ShoppingCart with CartProvider
│   ├── ShopifyVoiceAssistant.tsx # Main voice assistant UI (recording, transcription, TTS playback)
│   ├── components/
│   │   └── ShoppingCart.tsx      # Cart drawer (items, quantity controls, checkout sim)
│   ├── context/
│   │   └── CartContext.tsx       # React Context for global cart state (localStorage-backed)
│   ├── styles/
│   │   └── ShoppingCart.css
│   └── types/
│       └── cart.ts               # TypeScript types for cart items
│
├── graph/                        # LangGraph AI pipeline (Python)
│   ├── graph.py                  # Main graph compilation
│   ├── state.py                  # Pydantic TypedDict state schema
│   ├── nodes.py                  # All graph node implementations
│   ├── strategies.py             # Retrieval routing logic
│   ├── models/
│   │   └── llm.py                # LLM client management
│   ├── router/                   # Intent classification
│   │   ├── prompts.py
│   │   └── parser.py
│   ├── planner/                  # Retrieval strategy planning
│   │   ├── prompts.py
│   │   └── parser.py
│   ├── retriever/                # RAG + web search
│   │   ├── rag.py                # ChromaDB vector search with metadata filtering
│   │   └── web.py                # Web search integration
│   └── answerer/                 # Answer generation with citations
│       ├── prompts.py
│       └── parser.py
│
├── voice/                        # FastAPI backend + TTS
│   ├── api.py                    # REST API endpoints + CORS config
│   └── tts.py                    # OpenAI TTS wrapper (chunking, duration estimation)
│
├── tests/                        # Python test suite
│   ├── test_router.py
│   ├── test_planner.py
│   ├── test_planner_flow.py
│   ├── test_retriever.py
│   └── test_answerer.py
│
├── scripts/
│   └── extract_metadata.py       # Data preprocessing
│
├── data/
│   └── amazon_enriched.parquet   # Product dataset
│
├── chroma_db/                    # Vector database (ChromaDB)
│
├── handoff_notes/
│   ├── handoff_readme.md         # Team onboarding guide
│   └── integration_guide.md      # Integration specifications
│
├── requirements.txt              # Python dependencies
├── package.json                  # Node.js dependencies
├── vercel.json                   # Vercel deployment (SPA rewrite)
├── start_api.sh                  # API startup script
├── pytest.ini                    # Pytest config
├── .env.example                  # Backend env template
└── FRONTEND_ENV_EXAMPLE          # Frontend env template
```

---

## Development Workflows

### Frontend

```bash
npm install          # Install dependencies
npm run dev          # Dev server at http://localhost:5173
npm run build        # Type-check + production build (tsc -b && vite build)
npm run lint         # ESLint
npm run preview      # Preview production build
```

### Backend API

```bash
pip install -r requirements.txt

# Start FastAPI server (recommended)
./start_api.sh

# Or manually
uvicorn voice.api:app --reload --host 0.0.0.0 --port 8000
```

### Python Tests

```bash
pytest tests/ -v                   # All tests
python tests/test_router.py        # Router node
python tests/test_planner.py       # Planner node
python tests/test_retriever.py     # Retriever node
python tests/test_answerer.py      # Answerer node
```

### Demo

```bash
python demo.py        # Run full pipeline demonstration
```

---

## Environment Variables

### Frontend (`.env`)

```
VITE_API_URL=http://localhost:8000
```

### Backend (`.env`)

```
OPENAI_API_KEY=sk-...
CORS_ORIGINS=http://localhost:3000,http://localhost:5173,http://localhost:4173
```

See `.env.example` and `FRONTEND_ENV_EXAMPLE` for templates.

---

## API Endpoints (FastAPI)

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check |
| `POST` | `/api/tts` | Generate TTS audio |
| `GET` | `/api/tts/audio/{audio_id}` | Serve generated audio |
| `POST` | `/api/query` | Full pipeline: query → LangGraph → TTS |
| `POST` | `/api/cleanup` | Remove old audio files |

---

## AI Pipeline — LangGraph Graph

The backend processes queries through a sequential graph:

```
Router (intent classification)
   ↓
Planner (retrieval strategy)
   ↓
Conditional branch:
   ├─→ rag_retriever_node   (private ChromaDB only)
   ├─→ web_retriever_node   (live web search only)
   └─→ hybrid_retriever_node (both combined)
   ↓
Answerer (natural language response with citations)
   ↓
END
```

### Node responsibilities

| Node | File | Purpose |
|------|------|---------|
| `router_node` | `graph/router/` | Classify intent: `product_search`, `comparison`, `recommendation`, `availability_check` |
| `planner_node` | `graph/planner/` | Select strategy: `rag_only`, `web_only`, or `hybrid` |
| `rag_retriever_node` | `graph/retriever/rag.py` | ChromaDB vector search with metadata filtering |
| `web_retriever_node` | `graph/retriever/web.py` | Web search for live data |
| `hybrid_retriever_node` | `graph/retriever/` | Merge results from both |
| `answerer_node` | `graph/answerer/` | Generate final answer with citations |

The graph state schema is defined in `graph/state.py` as a Pydantic `TypedDict`.

---

## Key Conventions

### TypeScript / Frontend

- **Strict mode** TypeScript (`tsconfig.app.json`)
- **Naming**: camelCase for variables/functions, PascalCase for components and types
- **CSS**: Hyphenated class names (`.cart-icon-button`, `.pixel-page`)
- **State management**: React Context (`CartContext`) with `useContext` hook; no external state library
- **Persistence**: Shopping cart persisted via `localStorage`
- **Icons**: Lucide React only (`Mic`, `Upload`, `Square`, `Play`, `Pause`, etc.)
- **Audio**: Web Audio API for waveform visualization; `HTMLAudioElement` for TTS playback
- **Build tool**: Vite 7 with Rolldown (`rolldown-vite`)

### Python / Backend

- **Naming**: `snake_case` throughout
- **Type hints**: Full annotations required; Pydantic models for API I/O
- **Async**: FastAPI routes use `async def`; sync graph nodes use `def`
- **Logging**: Use `import logging` and `logger = logging.getLogger(__name__)` per module
- **Error handling**: Raise `HTTPException` in API layer; use try/except in audio operations
- **File IDs**: UUID-based for generated audio files
- **LangGraph state**: Always mutate via TypedDict keys, not class attributes
- **Prompts**: Kept in dedicated `prompts.py` files per module — do not inline prompts in node logic

### Graph Development Rules

- New pipeline stages belong in their own subdirectory under `graph/`
- Each stage has: `__init__.py`, `prompts.py`, `parser.py`
- Node functions are registered in `graph/nodes.py` and wired in `graph/graph.py`
- Conditional routing is driven by `graph/strategies.py`

---

## Tech Stack Summary

| Layer | Technology |
|-------|-----------|
| Frontend framework | React 19.2 |
| Language (FE) | TypeScript 5.9, strict mode |
| Build tool | Vite 7 / Rolldown |
| Styling | Plain CSS, CSS Grid |
| Icons | Lucide React |
| Backend framework | FastAPI 0.104+ |
| Language (BE) | Python 3.10+ |
| AI orchestration | LangGraph 0.2+ / LangChain 0.3+ |
| LLM | OpenAI (GPT-4-class) |
| Speech-to-Text | OpenAI Whisper |
| Text-to-Speech | OpenAI TTS API |
| Vector DB | ChromaDB |
| Data format | Parquet (pandas + pyarrow) |
| Testing | pytest (Python), ESLint (TS) |
| Deployment | Vercel (frontend SPA) |

---

## Important Files for AI Assistants

When working on specific areas, start by reading these files:

| Task | Read first |
|------|-----------|
| Frontend voice UI | `src/ShopifyVoiceAssistant.tsx` |
| Shopping cart | `src/components/ShoppingCart.tsx`, `src/context/CartContext.tsx`, `src/types/cart.ts` |
| Adding a graph node | `graph/nodes.py`, `graph/graph.py`, `graph/state.py` |
| Modifying retrieval | `graph/retriever/rag.py`, `graph/retriever/web.py`, `graph/strategies.py` |
| API endpoints | `voice/api.py` |
| TTS behavior | `voice/tts.py` |
| LLM configuration | `graph/models/llm.py` |
| Integration contracts | `handoff_notes/integration_guide.md` |

---

## Notes

- `chroma_db/` contains the local vector database — do not commit large binary blobs
- `data/amazon_enriched.parquet` is the product dataset used for RAG — update via `scripts/extract_metadata.py`
- `tts_output/` (gitignored) stores generated audio files at runtime
- `vercel.json` rewrites all routes to `index.html` for SPA routing — required for Vercel deployment
- The frontend pixel art theme uses the `Press Start 2P` Google Font (loaded in `index.html`)
