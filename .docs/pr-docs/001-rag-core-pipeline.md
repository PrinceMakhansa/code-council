# PR: RAG Core Pipeline

**Author:** Person A
**Date:** 2026-08-06
**Branch:** `main`

## What this adds

The entire RAG core pipeline — four standalone Python modules that turn a codebase into an answerable knowledge base.

### Files

| File | Purpose |
|---|---|
| `backend/core/chunking.py` | Universal AST chunker (Python, JS, TS, Go, Rust, Java) |
| `backend/core/embeddings.py` | sentence-transformers wrapper (all-MiniLM-L6-v2) |
| `backend/core/retrieval.py` | ChromaDB ingest + query + `retrieve_and_answer()` |
| `backend/core/generation.py` | Provider-agnostic LLM generation |
| `backend/requirements.txt` | Pinned dependencies |
| `.env.example` | Updated with LLM config vars |
| `AGENTS.md` | Agent instruction file |
| `docs/pr-docs/` | PR documentation folder |

## Integration contract

```python
# backend/core/retrieval.py
def retrieve_and_answer(question: str, repo_id: str) -> dict:
    # Returns: {"answer": str, "citations": [{"file": str, "line_start": int, "line_end": int}]}
```

Person B imports this directly. No other integration points needed.

## Design decisions

| Decision | Choice | Rationale |
|---|---|---|
| Parser | tree-sitter-language-pack | One library, 100+ languages, no version hell |
| Embedding model | all-MiniLM-L6-v2 | Compatible with transformers 5.x (jina model broke) |
| Chunk granularity | Function + class (stop recursion) | Class = one chunk, methods not duplicated |
| Vector store | ChromaDB PersistentDisk | Survives restarts, simple local setup |
| LLM | Provider-agnostic via env vars | User picks their own provider/key |
| Fallback for unsupported files | Fixed-size line chunks | No silent skips |

## Validated

- chunk_repo on test repos: produces correct chunks with metadata
- ingest_repo: stores in ChromaDB, safe to re-run (upsert)
- retrieve: returns relevant chunks for questions
- Non-existent repo: clear "not ingested" error
- Re-ingest: no duplicate errors

## Not yet tested

- `retrieve_and_answer()` with real LLM call — waiting for API key configuration

## Blocking dependencies for Phase 2

Person B needs:
- `retrieve_and_answer()` and `ingest_repo()` to build `/ask` and `/ingest` endpoints
- Deployed backend URL for frontend integration
