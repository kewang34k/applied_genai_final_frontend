# CLAUDE.md — AI Assistant Guide for `applied_genai_final_frontend`

> This file provides context for AI coding assistants (Claude, Copilot, etc.) about the codebase structure, conventions, and development workflows.

---

## Project Overview

This is a **Python-based multi-agent AI shopping assistant** built with LangGraph. Despite the "frontend" name, the primary implementation is a backend agentic orchestration pipeline. A React/TypeScript UI prototype (`voice_shopping_assistant_ui.tsx`) and a planned Streamlit UI are present but not yet the primary focus.

The system answers natural language product queries by routing through a pipeline:

```
User Query → Router → Planner → Retriever (RAG / Web / Hybrid) → Answerer → Response
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Agent Orchestration | LangGraph (>=0.2.0) |
| LLM Framework | LangChain (>=0.3.0) |
| Local LLM | Qwen 2.5 1.5B Instruct (HuggingFace) |
| Embeddings | sentence-transformers/all-MiniLM-L6-v2 |
| Vector DB | Chroma (persisted in `chroma_db/`) |
| Data | Amazon product dataset (`data/amazon_enriched.parquet`) |
| Voice (planned) | OpenAI Whisper (ASR) + OpenAI TTS |
| UI (planned) | Streamlit or React |
| Testing | pytest |
| Linting/Formatting | ruff + black |
| Config | python-dotenv + pydantic-settings |

---

## Directory Structure

```
applied_genai_final_frontend/
├── graph/                        # Core pipeline (primary codebase)
│   ├── router/                   # Intent classification
│   │   ├── prompts.py            # Routing prompt with examples
│   │   └── parser.py             # Pydantic output models
│   ├── planner/                  # Retrieval strategy planning
│   │   ├── prompts.py
│   │   └── parser.py
│   ├── retriever/                # Document retrieval
│   │   ├── rag.py                # Chroma vector search
│   │   └── web.py                # Web search (currently mock)
│   ├── answerer/                 # Answer generation
│   │   ├── prompts.py
│   │   └── parser.py             # Citation extraction
│   ├── models/
│   │   └── llm.py                # Singleton LLM loader (Qwen 2.5)
│   ├── nodes.py                  # LangGraph node implementations
│   ├── state.py                  # GraphState TypedDict schema
│   ├── graph.py                  # Graph assembly and compilation
│   └── strategies.py             # Conditional routing logic
├── scripts/
│   ├── extract_metadata.py       # LLM-based metadata extraction (one-time)
│   └── index_data.py             # Index parquet data into Chroma
├── tests/
│   ├── test_router.py
│   ├── test_planner.py
│   ├── test_planner_flow.py
│   ├── test_retriever.py
│   └── test_answerer.py
├── data/
│   └── amazon_enriched.parquet   # Amazon product dataset (69 KB)
├── chroma_db/                    # Persisted vector database (gitignored)
├── handoff_notes/
│   ├── handoff_readme.md         # Team assignments
│   └── integration_guide.md     # Module contracts and interfaces
├── examples/
│   └── integration_examples.py  # Usage examples per team
├── voice/                        # NOT YET IMPLEMENTED (ASR/TTS)
├── ui/                           # NOT YET IMPLEMENTED (Streamlit)
├── voice_shopping_assistant_ui.tsx  # React UI prototype (659 lines)
├── demo.py                       # End-to-end pipeline demo
├── requirements.txt
└── pytest.ini
```

---

## Core Architecture

### GraphState (`graph/state.py`)

All data flows through this TypedDict:

```python
class GraphState(TypedDict):
    query: str                   # Raw user input
    task: str                    # "product_search" | "comparison" | "recommendation" | "availability_check"
    constraints: dict            # {product, min_price, max_price, material, brand}
    safety_flags: List[str]      # ["medical_advice", "dangerous_product", "inappropriate_content"]
    plan: dict                   # {sources, retrieval_fields, comparison_criteria, filters}
    retrieved_docs: List[dict]   # Products from RAG/web search
    answer: str                  # Final natural language answer
    citations: List[str]         # ["DOC 1", "DOC 2", ...]
    step_log: List[dict]         # Execution trace for debugging/UI
```

### Pipeline Nodes

Each node lives in `graph/nodes.py` and is wired together in `graph/graph.py`:

1. **Router** — Extracts `task`, `constraints`, `safety_flags` from query using an LLM chain
2. **Planner** — Decides which `sources` (RAG/web/both), `retrieval_fields`, `comparison_criteria`, and `filters` to use
3. **Retriever** (3 variants) — `rag_node`, `web_node`, `hybrid_node` — selected by conditional routing in `graph/strategies.py`
4. **Answerer** — Generates a concise (<100 word) answer with `[DOC X]` citations

### LLM Pattern

All chains follow the LangChain Expression Language (LCEL) pattern:

```python
chain = (
    {"query": RunnablePassthrough()}
    | prompt_template
    | llm
    | parse_function
)
```

The LLM singleton is defined in `graph/models/llm.py` and shared across all modules. It uses Qwen 2.5 1.5B Instruct with `temperature=0.1`, `max_new_tokens=128`, and `dtype=float32` (to avoid NaN/inf on some hardware).

---

## Key Conventions

### Code Style

- **Formatter:** `black` — run `black .` before committing
- **Linter:** `ruff` — run `ruff check .` before committing
- **Python version:** 3.10+
- **Imports:** stdlib → third-party → local, grouped with blank lines

### Error Handling

Every node has try/except with sensible defaults:
- Router failure → defaults to `task="product_search"`, empty constraints
- Planner failure → defaults to `sources=["private_rag"]`, basic fields
- Answerer failure → returns a plain text summary

Do not remove fallback logic from nodes — it keeps the pipeline resilient.

### State Updates

Nodes must always append to `step_log`:

```python
state["step_log"].append({
    "step": "node_name",
    "status": "success" | "error",
    "detail": "..."
})
```

### Safety Flags

The router detects three flags. Downstream nodes should respect these — do not generate product answers when safety flags are present.

### Citations

The answerer uses `[DOC X]` inline citations (1-indexed, matching `retrieved_docs` order). The parser in `graph/answerer/parser.py` extracts these with regex. Maintain this format.

---

## Development Workflows

### Setup

```bash
pip install -r requirements.txt
```

Requires a `.env` file for API keys (OpenAI, Anthropic, Google, HuggingFace — as needed).

### Running the Pipeline

```bash
python demo.py
```

Or programmatically:

```python
from graph.graph import create_graph

graph = create_graph()
result = graph.invoke({"query": "organic shampoo under $20", "step_log": []})
print(result["answer"])
```

### Running Tests

```bash
pytest tests/ -v              # All tests
pytest tests/test_router.py   # Single module
pytest tests/ -k "safety"     # By keyword
```

Tests use real LLM calls — they may be slow. Mock the LLM when adding new unit tests for logic-only functions.

### Data Indexing (one-time setup)

```bash
python scripts/extract_metadata.py   # Enrich parquet with LLM-extracted metadata
python scripts/index_data.py         # Index into Chroma
```

The `chroma_db/` directory is gitignored. Collaborators must run indexing locally or share the DB out-of-band.

---

## Active Team Responsibilities

| Team | Owns | Status |
|---|---|---|
| Core Pipeline | `graph/` (all) | Complete |
| RAG | `graph/retriever/rag.py`, `scripts/` | Improvement ongoing |
| Web Search | `graph/retriever/web.py` | Mock — needs real API (MCP/Serper/Brave) |
| Voice | `voice/` | Not started |
| UI | `ui/`, `voice_shopping_assistant_ui.tsx` | Prototype only |

See `handoff_notes/handoff_readme.md` for detailed team assignments and `handoff_notes/integration_guide.md` for module contracts (input/output schemas, function signatures).

---

## Integration Points

### Adding Web Search

Replace `graph/retriever/web.py` with a real implementation. The function signature must remain:

```python
def web_search(query: str, filters: dict) -> List[dict]:
    # Returns list of dicts with keys:
    # doc_id, title, price, category, brand, material, content, score, source
```

### Adding Voice

Create `voice/asr.py` and `voice/tts.py`. ASR should return a `str` transcript. TTS should accept a `str` and return audio bytes or a file path.

### Adding UI

The Streamlit UI (`ui/`) should call `graph.graph.create_graph()` and pass user queries. Display `step_log` for execution trace and `retrieved_docs` as product cards.

---

## Git Workflow

- Feature branch: `claude/add-claude-documentation-VM8NK` (current)
- Main remote: `origin/main`
- Commit style: `type(scope): message` (e.g., `feat(router): add price normalization`)
- Push: `git push -u origin <branch-name>`

---

## Known Issues / TODOs

- `graph/retriever/web.py` returns mock data — not production-ready
- `voice/` and `ui/` directories are empty stubs
- Chroma DB is not committed — requires local setup
- LLM loading is slow on first call (model download + initialization)
- `graph/strategies.py` has an `autonomous` router that is a stub (`TODO`)
