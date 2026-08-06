# AGENTS.md — CodeCouncil

Web-based AI assistant for understanding and reviewing codebases. Semester project for AI course (01CE0525), 2-person team.

## Status

**Phase 0 — no application code exists yet.** Only `docs/`, `.env.example`, `.gitignore`, and `CLAUDE.md`. All source directories are empty placeholders.

## What to build first

After Phase 0 setup, the next files in order:

1. `backend/core/chunking.py` — AST-based function/class chunking (start with Python's `ast` module)
2. `backend/core/embeddings.py` — sentence-transformers wrapper
3. `backend/core/retrieval.py` — ChromaDB query + `retrieve_and_answer()` per contract below
4. `backend/core/generation.py` — raw Gemini API call (no framework wrapper)
5. `backend/api/main.py` — FastAPI app with `/ask` and `/ingest`
6. `frontend/` — React chat UI + verdict visualization

Follow build phases top-to-bottom in `docs/build-checklist.md` — later phases depend on earlier ones.

## Architecture rule (do not break)

The RAG core and agent orchestration are **plain Python functions** with no framework dependency (no LangGraph/CrewAI) and no web-specific code inside them. FastAPI just calls these functions. This enables a future CLI/local mode nearly for free.

## Integration contract (shared function — signature changes require team agreement)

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

Define a similar contract for `run_agent_review(change_description, repo_id) -> dict` before building the agent orchestration.

## Tech stack (locked — do not substitute without team discussion)

- Backend: Python, FastAPI
- Frontend: React
- Embeddings: sentence-transformers (local)
- Vector store: ChromaDB
- LLM: Gemini API (pretrained, raw calls — no framework wrapper)
- Agent orchestration: custom Python (no external framework)
- Deployment: Render/Railway (backend), Vercel (frontend)

## Git workflow

- `main` is always demoable — never commit broken code directly
- Personal branches: `person-a`, `person-b`, or `feature/<name>`
- Merge into `main` via PR (even solo — forces self-review)
- Before each session: `git pull origin main`
- Commit message prefixes: `core:`, `agents:`, `api:`, `frontend:`
- Commit often in small chunks

## Folder ownership (primary conflict prevention)

- **Person A:** `backend/core/` — chunking, embeddings, retrieval, generation
- **Person B:** `backend/agents/`, `backend/api/`, `frontend/` — orchestration, FastAPI, React

Most daily work touches different files by design.

## Environment

- Copy `.env.example` to `.env` and fill in your own Gemini API key
- `.env` is gitignored — never commit real secrets
- Required vars: `GEMINI_API_KEY`, `CHROMA_DB_PATH=./chroma_data`
- Pin versions in `requirements.txt` / `package.json`

## Key references

- `docs/collaboration-workflow.md` — branching, commits, contract agreement process
- `docs/build-checklist.md` — phase-by-phase build sequence with blocking dependencies marked
- `docs/technical-plan.md` — architecture diagram, 8-week timeline, task split
- `docs/project-proposal.md` — problem statement, scope, course mapping
