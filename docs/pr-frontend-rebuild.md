# PR: frontend — Complete frontend rebuild + GitHub ingestion + bug fixes

**Branch:** `feature/frontend-rebuild`
**Date:** 2026-08-15
**Author:** Person B
**Merging into:** `main`

---

## Summary

Complete rebuild of the React frontend from scratch with a minimal black & white design system, permanent sidebar for repository management, GitHub URL ingestion support, and several backend bug fixes that were blocking end-to-end operation.

---

## What Changed

### Backend — `backend/core/retrieval.py`

**GitHub URL ingestion (`resolve_repo_path`)**
- Added `resolve_repo_path()` helper that detects HTTP/HTTPS/git URLs and clones them via `git clone --depth 1` into a local `.repos_cache/<repo_id>/` directory before chunking
- Cache check prevents re-cloning on repeat ingests
- Path is anchored to `__file__` so it works regardless of uvicorn's working directory

**ChromaDB path fix (`get_client`)**
- Changed default `chroma_data` path from `./chroma_data` (relative to cwd) to `__file__`-anchored absolute path — fixes `[Errno 22] Invalid argument` on Windows when uvicorn is launched from a different directory

**Safe chunk IDs (`_make_chunk_id`)**
- Replaced absolute Windows path chunk IDs (`D:\...\app.py:42`) with relative path IDs (`src/flask/app.py:42`) — eliminates colon-in-ID conflicts that caused ChromaDB upsert failures on Windows

---

### Backend — `backend/core/generation.py`

- Accepts both `LLM_API_KEY` and `GEMINI_API_KEY` env vars (either works)
- Added graceful fallback: returns informative message instead of raising if no key is set, so retrieval still works during development
- Added `"gemini"` as an explicit `LLM_PROVIDER` alias (routes to OpenRouter)

---

### Backend — `backend/api/main.py`

- `IngestRequest.repo_id` is now optional — auto-derived from the URL or path if omitted
- `/ingest` response now includes `repo_id` in the JSON so the frontend can display it
- Added `logging.exception()` calls so errors appear in uvicorn logs with full tracebacks
- Fixed `.rstrip(".git")` bug (was using Python string `.rstrip` semantics incorrectly) — replaced with `.replace(".git", "")`

---

### Frontend — complete rebuild

**Design system (`frontend/src/index.css`)**
- Strict black & white token system: `--bg`, `--surface`, `--elevated`, `--text`, `--text-2`, `--text-3`, `--border`, `--border-md`, `--border-lg`
- Full dual theme: `[data-theme="dark"]` (black base) and `[data-theme="light"]` (white base)
- All states expressed through weight, opacity, and border style — zero accent colors
- Smooth `0.15s` theme transitions

**Layout**
- Permanent left sidebar (220px) + main content area — replaces the old modal popup
- Header stripped to just the mode tab switcher

**New components**
- `Sidebar.jsx` — brand mark, repo list (click to switch), inline "Add repository" form with GitHub URL / Local Path tabs, API health dot, theme toggle
- `ChatView.jsx` — messages stream with typing indicator, starter prompts grid, citation pills with file + line range
- `ReviewView.jsx` — multi-agent council review form + agent opinion cards + verdict banner
- `Header.jsx` — minimal tab switcher only
- `services/api.js` — clean fetch client for `/health`, `/ask`, `/ingest`, `/review`

**App state (`App.jsx`)**
- Repo history list (all indexed repos available to switch)
- Theme persisted in `localStorage`
- Periodic `/health` polling every 10s

---

## Testing

| Test | Result |
|------|--------|
| `npm run lint` | 0 warnings, 0 errors |
| `npm run build` | ✅ clean build |
| `/ingest` — GitHub URL (`pallets/flask`) | ✅ 1170 chunks indexed |
| `/ingest` — repeated call (cache hit) | ✅ skips clone, re-indexes |
| `/ask` — question on flask repo | ✅ answer + citations returned |
| `/health` | ✅ `{"status": "ok"}` |
| Dark → Light theme toggle | ✅ persists across reload |
| Sidebar repo switch | ✅ context switches immediately |

---

## Known Gaps / Next Steps (Phase 3)

- LLM generation requires `GEMINI_API_KEY` or `LLM_API_KEY` in `.env` — without it, retrieval works but answers are a stub message
- `/review` endpoint not yet implemented (Phase 3) — ReviewView shows UI preview only
- No local-path validation on the frontend before sending to backend
- `.repos_cache/` should be added to `.gitignore`
