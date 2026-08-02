# Collaboration Workflow

**Companion to:** project-proposal.md, technical-plan.md
**Purpose:** how you and your teammate work in parallel without stepping on each other.

## 1. Repo structure (agree on this before either of you writes code)

```
project-root/
├── backend/
│   ├── core/              # Person A owns this
│   │   ├── chunking.py
│   │   ├── embeddings.py
│   │   ├── retrieval.py
│   │   └── generation.py
│   ├── agents/             # Person B owns this
│   │   ├── roles.py
│   │   ├── orchestration.py
│   │   └── aggregator.py
│   ├── api/                 # Person B owns this
│   │   └── main.py          # FastAPI app, imports from core/ and agents/
│   ├── requirements.txt
│   └── .env.example         # template only — real .env is gitignored
├── frontend/
│   ├── src/
│   └── package.json
├── tests/
├── .gitignore
└── README.md
```

Because folders are split by owner, most of your daily work happens in different files — this alone prevents the majority of merge conflicts.

## 2. Branching strategy

Keep it simple — you don't need a heavy Gitflow setup for a 2-person project.

- `main` — always working/demoable. Never commit broken code directly here.
- `person-a` and `person-b` — your personal working branches (or `feature/chunking`, `feature/agents`, etc. if you prefer per-feature branches)
- Merge into `main` via pull request, even solo — it forces a moment to review your own diff before it lands, and gives your teammate visibility into what changed.

**Workflow per feature:**
1. `git checkout -b feature/whatever` from latest `main`
2. Work, commit in small chunks (see §3)
3. `git push`, open a PR into `main`
4. Teammate does a quick skim (doesn't need to be a deep review — just "does this look right, does it break my stuff")
5. Merge, delete the branch

**Before starting work each day:** `git pull origin main` first, so you're never building on stale code.

## 3. Commit messages

Keep them short and prefixed by area, so `git log` is scannable:

```
core: add AST-based function chunking
agents: implement security-agent prompt template
api: wire /ask endpoint to retrieval function
frontend: add citation rendering in chat UI
```

Commit often (every working chunk of progress), not once a day in one giant commit — smaller commits = easier to spot where something broke, and smaller diffs = fewer conflicts if you do overlap on a file.

## 4. The integration contract (this is what actually prevents blocking)

Agree on function signatures **before** either of you builds the internals. Person B can build against a fake/stub version of Person A's function immediately, then swap in the real one later with zero code changes elsewhere.

```python
# core/retrieval.py — Person A builds the real version
def retrieve_and_answer(question: str, repo_id: str) -> dict:
    """
    Returns:
        {
            "answer": str,
            "citations": [{"file": str, "line_start": int, "line_end": int}, ...]
        }
    """
    ...

# Person B can stub this on day 1 and build the API/UI against it immediately:
def retrieve_and_answer(question: str, repo_id: str) -> dict:
    return {
        "answer": "This is a placeholder answer.",
        "citations": [{"file": "auth.py", "line_start": 10, "line_end": 20}]
    }
```

Do the same for the agent layer once it exists — define what `run_agent_review(change_description, repo_id) -> dict` returns, before building the real orchestration.

**Any time you want to change a shared function's signature, message your teammate first** — that's the one thing that *does* cause real breakage if done silently.

## 5. Environment & secrets

- Both of you need your own Gemini API key (free tier) — never commit real keys
- `.env` holds real secrets, is gitignored; `.env.example` holds the variable names only, is committed:
  ```
  GEMINI_API_KEY=your_key_here
  CHROMA_DB_PATH=./chroma_data
  ```
- Pin dependency versions in `requirements.txt` / `package.json` — "works on my machine" version drift is a common source of last-minute breakage right before a demo

## 6. Before merging into `main`

Quick checklist, doesn't need to be formal:
- [ ] Code runs without errors on a fresh pull (test this — don't assume)
- [ ] Didn't break the integration contract (function signatures unchanged, or teammate was told)
- [ ] No secrets/API keys committed
- [ ] Quick message to teammate: "merged X, here's what changed"

## 7. Weekly sync (even 15 minutes helps)

Quick check-in each week: what did you finish, what's blocked, does the integration contract still hold. This is what actually prevents the classic "we built two incompatible halves and found out the week before the deadline" problem.
