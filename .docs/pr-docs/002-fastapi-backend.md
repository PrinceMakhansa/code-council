# PR: FastAPI Backend API

**Author:** Person B
**Date:** 2026-08-08
**Branch:** `main`

## What this adds

The FastAPI web layer that exposes Person A's RAG core as HTTP endpoints.

### Files

| File | Purpose |
|---|---|
| `backend/api/__init__.py` | Python package marker |
| `backend/api/main.py` | FastAPI app with `/health`, `/ask`, `/ingest` |
| `backend/requirements.txt` | Added `fastapi`, `uvicorn`, `python-multipart` |
| `docs/build-checklist.md` | Updated Phase 2 checkboxes |
| `README.md` | Added running instructions + API reference |

## Endpoints

| Endpoint | Method | Input | Core call | Response |
|----------|--------|-------|-----------|----------|
| `/health` | GET | — | — | `{"status": "ok"}` |
| `/ask` | POST | `{"question": str, "repo_id": str}` | `retrieve_and_answer(question, repo_id)` | `{"answer": str, "citations": [...]}` |
| `/ingest` | POST | `{"repo_id": str, "repo_path": str}` | `ingest_repo(repo_id, repo_path)` | `{"status": "ok", "chunks": int}` |

## Design decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | FastAPI | Native Pydantic validation, auto Swagger docs at `/docs` |
| CORS | Allow localhost:5173 + :3000 | Vite dev server + fallback React port |
| Error handling | try/except → HTTP 400 | Clean error messages for frontend consumption |
| API layer | Zero business logic | Deserializes → calls core → returns, per architecture rule |

## Contract compliance

The integration contract is unchanged:
```python
def retrieve_and_answer(question: str, repo_id: str) -> dict:
    # {"answer": str, "citations": [{"file": str, "line_start": int, "line_end": int}]}
```

The API imports and calls this directly — no wrapping, no transformation.

## Not yet done

- Frontend React UI (next phase)
- File upload (ingest currently takes a local path, not a zip upload)
