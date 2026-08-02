# Technical Build Plan

**Companion to:** project-proposal.md
**Purpose:** working reference for the two of you — architecture, timeline, task split, and definition of done.

## 1. Architecture (modular core, thin interfaces on top)

```
                ┌─────────────────────┐
                │   RAG CORE (shared)  │
                │                      │
Codebase ──────▶│ 1. AST chunking      │
                │ 2. Embeddings        │──▶ ChromaDB
                │ 3. Retrieval         │
                │ 4. LLM generation    │◀── Gemini API (raw, no fine-tune)
                └──────────┬───────────┘
                           │
             ┌─────────────┴─────────────┐
             │                           │
      ┌──────▼──────┐           ┌────────▼────────┐
      │  Q&A mode    │           │ Multi-agent mode │
      │ (ask & cite) │           │ (feature verdict) │
      └──────┬──────┘           └────────┬─────────┘
             │                           │
             └─────────────┬─────────────┘
                            │
                   ┌────────▼────────┐
                   │  FastAPI backend │
                   └────────┬────────┘
                            │
                   ┌────────▼────────┐
                   │  React frontend  │
                   │ (chat + verdict  │
                   │  visualization)  │
                   └─────────────────┘
```

**Key design rule:** the RAG core and agent orchestration are plain Python functions with no framework dependency (no LangGraph/CrewAI) and no web-specific code inside them. FastAPI just calls these functions. This is what makes a future CLI/local mode nearly free to add later.

## 2. Task split (2 people)

Split by **vertical slice**, not frontend/backend — so you both have working code from week 1 instead of one person blocked waiting on the other.

| | **Person A — RAG Core & Data** | **Person B — Agents, API & UI** |
|---|---|---|
| Owns | Chunking, embeddings, vector store, retrieval, single-shot Q&A generation | Multi-agent orchestration, FastAPI endpoints, React frontend, visualization |
| Also does | Citation metadata correctness, chunking quality tuning | Prompt design for agent roles, verdict aggregation logic, UI/UX polish |

Integration point: Person A exposes a clean function like `retrieve_and_answer(question) -> {answer, citations}`. Person B builds everything that calls it, and can start the agent orchestration loop against stub/dummy data before Person A's retrieval is fully polished.

## 3. Timeline (8 weeks — adjust to your actual deadline)

| Week | Person A | Person B | Milestone |
|---|---|---|---|
| **1** | Set up repo, test AST-based chunking on a sample codebase | Set up FastAPI skeleton + React skeleton, basic chat UI shell (no backend yet) | Both environments running |
| **2** | Embeddings + ChromaDB insert/query working end-to-end (script, no API yet) | Design the 2-3 agent roles + prompt templates (drafts, not wired up) | Retrieval works via script |
| **3** | Wire retrieval + Gemini generation into one function; add citations (file/line) | Wrap Person A's function in a FastAPI `/ask` endpoint; connect chat UI to it | **Milestone: working Q&A web app** |
| **4** | Improve chunking quality (nested functions/classes, imports); test on 2-3 real repos | Build the multi-agent orchestration loop (stub it against Person A's retrieval function) | Core RAG stable |
| **5** | Support multi-file / whole-repo ingestion; polish citation accuracy | Wire real agent roles into orchestration; get one full discussion→verdict cycle working | **Milestone: agents produce a verdict** |
| **6** | Buffer / bug fixing on retrieval; write report section on chunking + RAG design | Build the verdict/discussion visualization (React Flow or a simple timeline UI) | Verdict is visualized |
| **7** | Deploy backend (Render/Railway); help test end-to-end | Deploy frontend (Vercel); connect to deployed backend; UI polish | **Milestone: live deployed demo** |
| **8** | Final testing, write report, prep demo script | Final testing, write report, prep demo script | Submission-ready |

Build in a buffer week if your deadline allows — multi-agent debugging (week 4-5) is the most likely place to run over.

## 4. Definition of done for the "foundation"

You're done with the foundation when this works end to end, from a terminal script (no UI needed yet):

```python
question = "where is authentication handled in this repo?"
answer, citations = retrieve_and_answer(question)
# answer: a real, grounded answer
# citations: [{"file": "auth.py", "line": 42}, ...]
```

Once that's solid on 2-3 real test repos, everything else (agents, UI, deployment) is additive, not foundational — you can build it in any order and still always have a working demo as a fallback.

## 5. Stretch goals (priority order, only if time allows)

1. Local/CLI mode with user-provided API key or local model (Ollama) — swap in via the LLM abstraction layer
2. PDF ingestion added back in (pattern already worked out, just not the current priority)
3. Auto-generated repo architecture summary
