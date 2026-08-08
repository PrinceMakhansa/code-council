# CodeCouncil

A web-based AI assistant for understanding and reviewing codebases. Two modes:

- **Q&A** — ingest a codebase, ask natural-language questions, get grounded answers with file/line citations (Retrieval-Augmented Generation).
- **Multi-agent review** — submit a proposed change; specialized agents (Security, Performance, Architecture) analyze it using the same retrieved context, discuss, and produce a final verdict.

Built as a semester project for the Artificial Intelligence course (01CE0525).

## Project status

Early development — see `docs/build-checklist.md` for the current build sequence and `docs/technical-plan.md` for the architecture.

## Setup

```bash
# Backend
python -m venv .venv
source .venv/bin/activate   # or .venv\Scripts\activate on Windows
pip install -r backend/requirements.txt

# Frontend
cd frontend
npm install
```

Copy `.env.example` to `.env` and fill in your Gemini API key.

## Running

```bash
# Backend (from repo root)
cd backend
uvicorn api.main:app --reload --port 8000

# API docs: http://localhost:8000/docs
```

## API

| Endpoint | Method | Body | Returns |
|----------|--------|------|---------|
| `/health` | GET | — | `{"status": "ok"}` |
| `/ask` | POST | `{"question": str, "repo_id": str}` | `{"answer": str, "citations": [...]}` |
| `/ingest` | POST | `{"repo_id": str, "repo_path": str}` | `{"status": "ok", "chunks": int}` |

## Integration contract

This is the single shared function between the RAG core and the API/UI. **Any signature change must be agreed by the team first.**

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

A similar contract will be defined for `run_agent_review(change_description, repo_id) -> dict` once the multi-agent layer starts.

## Repo layout

```
backend/
  core/         # RAG core — chunking, embeddings, retrieval, generation
  agents/       # Multi-agent orchestration
  api/          # FastAPI app
frontend/       # React app
docs/           # Proposal, technical plan, build checklist, workflow
```

See `docs/collaboration-workflow.md` for folder ownership and git conventions.
