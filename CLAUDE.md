# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project: CodeCouncil (working title)

A web-based AI assistant for understanding and reviewing codebases, built as a semester project for the Artificial Intelligence course (01CE0525) by a 2-person team. Two modes:

1. **Q&A mode** — ingest a codebase, answer natural-language questions with file/line citations (RAG).
2. **Multi-agent review** — submit a proposed change, multiple role-based agents (Security, Performance, Architecture) each analyze it using the same retrieved context, discuss for up to 2 rounds, and produce a final verdict.

Full design rationale: `docs/project-proposal.md`. Build sequence and definition of done: `docs/build-checklist.md`.

## Status

Repo is in **Phase 0 (setup)**. Source directories exist as empty placeholders — no application code yet:

```
backend/core/         # chunking, embeddings, retrieval, generation — empty
backend/core/agents/  # roles, orchestration, aggregator — empty (note: a stray empty agents/api/ subdir also exists)
backend/api/          # FastAPI app — does not exist yet
frontend/             # React app — does not exist yet
```

When creating the first files, follow the structure in `docs/collaboration-workflow.md` §1 exactly.

## Architecture (from docs/technical-plan.md)

```
Codebase → [AST chunking → Embeddings → ChromaDB] → Retrieval → Gemini API
                                                              ↓
                                          ┌── Q&A mode (ask & cite)
                                          └── Multi-agent mode (feature verdict)
                                                              ↓
                                                       FastAPI → React UI
```

**Key design rule:** the RAG core and agent orchestration are plain Python functions with no framework dependency (no LangGraph/CrewAI) and no web-specific code inside them. FastAPI just calls these functions. This is what makes a future CLI/local mode nearly free to add later.

## Tech stack (locked in, do not substitute without team discussion)

- **Backend:** Python, FastAPI
- **Frontend:** React
- **Embeddings:** sentence-transformers (local, no API cost)
- **Vector store:** ChromaDB
- **LLM:** Gemini API (pretrained, no fine-tuning) — raw calls, no framework wrapper
- **Agent orchestration:** custom Python (no external framework)
- **Deployment:** Render/Railway (backend), Vercel (frontend)

## The integration contract (do not break this)

This is the single shared function between the two team members. **Any signature change must be communicated before it lands.** From `docs/collaboration-workflow.md` §4:

```python
# backend/core/retrieval.py
def retrieve_and_answer(question: str, repo_id: str) -> dict:
    """
    Returns:
        {
            "answer": str,
            "citations": [{"file": str, "line_start": int, "line_end": int}, ...]
        }
    """
    ...
```

Define a similar contract for `run_agent_review(change_description, repo_id) -> dict` once the agent layer is started, before writing orchestration code.

## Environment

- Real secrets live in `.env` (gitignored). `.env.example` (currently empty) should hold the variable names only — must include `GEMINI_API_KEY` and `CHROMA_DB_PATH=./chroma_data`.
- Each developer needs their own Gemini API key (free tier).
- Pin dependency versions in `requirements.txt` / `package.json`.

## Git workflow (from docs/collaboration-workflow.md)

- `main` is always demoable. Never commit broken code directly.
- Personal working branches: `person-a` or `person-b`, or `feature/<name>` per feature.
- Merge into `main` via PR, even solo — forces a self-review and gives the teammate visibility.
- Before each session: `git pull origin main` first.
- Commit messages are prefixed by area: `core:`, `agents:`, `api:`, `frontend:` (e.g. `core: add AST-based function chunking`).
- Commit often, in small working chunks.
- Folder ownership (`backend/core/` vs `backend/agents/` + `backend/api/`) is the primary conflict-prevention strategy — most daily work touches different files.

## What does not exist yet (build these next)

Per `docs/build-checklist.md`, after Phase 0 setup:
- `backend/core/chunking.py` — AST-based function/class chunking with file path + line range + symbol name metadata
- `backend/core/embeddings.py` — sentence-transformers wrapper
- `backend/core/retrieval.py` — ChromaDB query, then `retrieve_and_answer()` per the contract
- `backend/core/generation.py` — Gemini API call (raw, no framework)
- `backend/api/main.py` — FastAPI app with at least `/ask` and `/ingest` endpoints
- `frontend/` — React chat UI + verdict visualization (React Flow or custom timeline)
- `requirements.txt`, `package.json` — with pinned versions

Stretch goals (only after the above is deployed): local/CLI mode with user API key or Ollama, PDF ingestion, auto-generated repo architecture summary.
