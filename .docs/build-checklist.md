# Build Checklist — Step by Step

**Companion to:** project-proposal.md, technical-plan.md, collaboration-workflow.md
**How to use this:** work top to bottom, phase by phase. Don't start a phase until the previous one's checkboxes are done — later phases build directly on earlier ones. Check items off as you go so both of you can see progress at a glance.

## ⚠️ Where it's actually sequential (not parallel)

Almost everything in this plan runs in parallel — the exceptions below are marked inline with ⚠️ **BLOCKING**. Everywhere else, keep working on your own track; you don't need to wait.

1. **Phase 1 → Phase 2 handoff:** Person B can build the API/UI against a *stub* the whole time, but can't do *real* integration testing until Person A's actual `retrieve_and_answer()` is done and matches the agreed signature.
2. **Ingestion function:** Person B's `/ingest` endpoint needs Person A's real ingestion function to exist first — can stub the endpoint's response, but can't wire it for real until then.
3. **Deployment order:** Person B's frontend needs the live backend URL before it can be deployed and fully tested — Person A should deploy first, then hand off the URL.

---

## Phase 0 — Setup (both, together, ~1 session)

- [x] Create the GitHub repo, add both of you as collaborators
- [x] Set up folder structure (`backend/core/`, `backend/agents/`, `backend/api/`, `frontend/`) as agreed in the workflow doc
- [x] Add `.gitignore` (Python + Node defaults, plus `.env`)
- [ ] Both get an LLM API key, add to your own local `.env` (never commit it) — *provider-agnostic, pick your own*
- [x] Agree on the function signature for `retrieve_and_answer()` (see workflow doc §4) — write it down in the repo README even before it's implemented
- [ ] Pick 2-3 test repos you'll use throughout (small, real open-source Python/JS repos — 10-50 files is a good size)

---

## Phase 1 — RAG Core (Person A leads, Person B stubs against it)
### Person A

- [x] Write a script that walks a repo's file tree and lists all files — *done: `chunk_repo()` in `chunking.py`*
- [x] Implement AST-based chunking for multiple languages (tree-sitter) — chunk by function/class, not fixed character count
- [x] Store chunk metadata alongside each chunk: file path, start line, end line, function/class name
- [x] Set up `sentence-transformers`, embed a batch of chunks, confirm it runs
- [x] Set up ChromaDB, insert embedded chunks, run a test similarity query manually
- [x] Write `retrieve(question) -> list[chunk]` — takes a question, returns top-k relevant chunks
- [x] Write `generate_answer(question, chunks) -> answer` — sends question + chunks to LLM, returns answer text
- [x] Combine into `retrieve_and_answer(question, repo_id) -> {answer, citations}` matching the agreed signature
- [ ] Test on your 2-3 sample repos with 5-10 real questions each; note where retrieval quality is bad and iterate on chunking — *waiting for LLM API key*

**Status:** Core pipeline built and validated standalone. LLM generation ready — activates once Person A adds an API key to `.env`.

### Person B (in parallel, not blocked)
- [x] Build `retrieve_and_answer()` as a stub returning fake data — *skipped: real function was already available, wired directly*
- [x] Set up FastAPI project skeleton, one `/ask` endpoint that calls the stub
- [x] Set up React project skeleton, basic chat UI (input box + message list)
- [x] Wire the chat UI to call the `/ask` endpoint and display the response

**✅ Phase 1 done when:** Person A's real `retrieve_and_answer()` works standalone in a terminal script on real repos, AND Person B's chat UI successfully calls a (still-stubbed) `/ask` endpoint end-to-end.

> **Current state (2026-08-15):** Phase 1 fully complete. FastAPI wired to real `retrieve_and_answer()`. React frontend rebuilt from scratch (sidebar layout, black & white minimal design, dark/light theme toggle). GitHub URL ingestion working — tested on `pallets/flask` (1170 chunks indexed and queried successfully). LLM generation activates once `GEMINI_API_KEY` is set in `.env`.

> ⚠️ **BLOCKING going into Phase 2:** Person B cannot swap the stub for the real function until Person A's version is done and matches the agreed signature exactly. If Person A is running behind, Person B should keep polishing the UI/UX against the stub rather than sitting idle.

---

## Phase 2 — Wire Core into the Web App

### Person A
- [x] Hand off `retrieve_and_answer()` — signature confirmed matching
- [x] Add a repo ingestion function: `ingest_repo(repo_id, repo_path)` — handles chunking + embedding + ChromaDB upsert in one call
- [x] Help debug integration issues — fixed Windows ChromaDB `[Errno 22]` path bug
- [x] Harden ingestion reliability/security: remote host allowlist + cache refresh policy to avoid stale repo reuse

### Person B
- [x] Replace the stub in `/ask` with the real `retrieve_and_answer()`
- [x] Add a `/ingest` endpoint that accepts a repo path (local or GitHub URL) and calls `ingest_repo()`
- [x] Add a `/health` endpoint for health checks
- [x] Update the frontend: sidebar with inline repo ingestion form (GitHub URL + local path support)
- [x] Render citations properly in the UI (file path + line range pills)
- [x] Loading/error states in the UI (typing indicator, inline error messages, ingest feedback)

**✅ Phase 2 done when:** a real user can open the web app, connect a real repo, ask a question, and get a cited answer — **this is your first fully working demo, and your safety net if later phases run late.**

---

## Phase 3 — Multi-Agent Layer

### Person B (leads this phase)
- [ ] Define 2-3 agent roles (e.g. Security, Performance, Architecture) and write a distinct prompt template for each — same retrieved context, different framing/instructions per role
- [ ] Write `run_single_agent(role, change_description, chunks) -> opinion` for one agent
- [ ] Write the orchestration loop: Round 1 = each agent gives an independent opinion using Person A's retrieval; Round 2 = each agent sees the others' Round-1 opinions and can revise once (cap it at 2 rounds — don't let it run open-ended)
- [ ] Write a simple aggregator: combine the final opinions into one verdict (start rule-based — e.g. "any agent flags high-risk → verdict is 'needs changes'" — a judge-agent is a nice upgrade later, not required)
- [ ] Add a `/review` endpoint that takes a feature/change description and returns the full discussion + verdict

### Person A (in parallel)
- [x] Improve chunking to handle nested functions, classes, and basic import resolution (this raises retrieval quality noticeably)
- [x] Test ingestion + retrieval on a repo with a different language than your first test (confirms your chunking isn't accidentally Python-only if that matters to your scope)
- [x] Start drafting the report section on chunking/retrieval design decisions (do this while it's fresh, not at the end)

**Status update (Person A):**
- Nested symbol chunking + import resolution implemented in `backend/core/chunking.py`.
- Cross-language validation added in `backend/tests/test_chunking_person_a.py` (Python + JavaScript AST chunk extraction).
- Draft design notes added in `.docs/explained/002-person-a-chunking-retrieval-notes.md`.

**✅ Phase 3 done when:** submitting a feature description through `/review` returns a real multi-round discussion and a final verdict, using actual retrieved context from a connected repo.

---

## Phase 4 — Visualization

### Person B
- [x] Design the visualization: a simple timeline/flow showing each agent's Round-1 opinion, Round-2 revision (if any), and the final verdict — clarity over cleverness here
- [x] Build it in React (React Flow works well for this, or a simpler custom timeline component if you want to avoid a new dependency)
- [x] Connect it to the `/review` response
- [x] Polish: color-code by verdict (approve/needs-changes/risky), make agent reasoning readable at a glance

### Person A
- [x] Bug-fix pass on retrieval based on everything found in Phases 2-3
- [x] Help test the visualization against a variety of repos/questions to catch retrieval-driven edge cases (e.g. no relevant chunks found)

**✅ Phase 4 done when:** the verdict visualization renders correctly for at least 3 different test feature-descriptions.

---

## Phase 5 — Deployment

### Person A
- [ ] Deploy backend (Render or Railway free tier) — confirm ChromaDB persistence works in the deployed environment, not just locally
- [ ] Set environment variables (API keys) securely on the host, not in code

### Person B
- [ ] Deploy frontend (Vercel)
- [ ] Point it at the deployed backend URL
- [ ] Full end-to-end test on the live deployment, not just localhost — this catches CORS issues, env var mismatches, etc.

> ⚠️ **BLOCKING:** Person B needs the live backend URL from Person A before this step can be finished for real. Person A should deploy first and hand off the URL — Person B can prep the frontend deployment config in the meantime, just can't do the final connect-and-test until the URL exists.

**✅ Phase 5 done when:** you have one shareable live link that works for a stranger with no setup.

---

## Phase 6 — Wrap-up

### Both
- [ ] Write/finish the project report (architecture, syllabus mapping, design decisions, what you'd improve with more time)
- [ ] Prepare a short demo script (3-5 real questions/features to run live, plus a fallback recording in case live demo/API has issues on the day)
- [ ] Clean up the README so a professor or interviewer could understand the project from it alone
- [ ] Add this project to your resume/portfolio with the live link

---

## Stretch (only after everything above is done)

- [ ] Local/CLI mode with user's own API key or Ollama
- [ ] PDF ingestion added back in
- [ ] Auto-generated repo architecture summary
