# CodeCouncil — Explained Like You're Human

> A fun guide to understanding what we built, why it works, and what's next.
> No jargon without explanation. No assumptions. Just analogies and code.

---

## The Big Idea

Imagine you're a new developer joining a company. You're handed a 50,000-line codebase and told: *"Figure out how authentication works."*

What do you do?

You could:
1. Read every file one by one (boring, slow)
2. Ask a senior dev (they're busy)
3. Search for "auth" and hope for the best (incomplete)

**CodeCouncil does something smarter:** It reads the whole codebase, understands the structure, and answers your question with exact file and line references.

That's what we built.

---

## The Library Analogy

Think of our system as a **super-intelligent librarian**.

```
┌─────────────────────────────────────────────────────────────┐
│                    THE LIBRARY                               │
│                                                             │
│   You walk in with a question:                              │
│   "Where do they handle user login?"                        │
│                                                             │
│   The librarian:                                            │
│   1. Knows where every book is (chunking)                   │
│   2. Understands what each book is about (embeddings)       │
│   3. Finds the most relevant books (retrieval)              │
│   4. Reads them and answers you (generation)                │
│                                                             │
│   Answer: "Check the login page, shelf 3, lines 45-67"      │
└─────────────────────────────────────────────────────────────┘
```

Now let's see how each piece actually works — with real code connections.

---

## Piece 1: Chunking — The Bookmark Maker

### Real Life Analogy

You have a 500-page cookbook. You want to find all recipes that use "chicken."

A smart approach: Bookmark the start and end of each recipe. Write down what each recipe is about. Now when someone asks about chicken, you check your bookmarks instead of reading 500 pages.

### What Our Code Does

Our `chunking.py` does exactly this for code:

```python
# This is what we tell it to look for:
"python": {
    "chunk_node_types": ["function_definition", "class_definition"],
}
```

**In plain English:** "Find every function and class. Remember where they start and end."

### Input → Output

```
INPUT:  A Python file with 5 functions
OUTPUT: 5 chunks, each with metadata

Chunk 1: {
    text: "def authenticate(user, password):\n    ...",
    file: "auth.py",
    start_line: 10,
    end_line: 25,
    symbol: "authenticate",
    language: "python"
}
```

### The Tree-Sitter Magic

We use `tree-sitter` to understand code structure. Think of it like a **grammar expert** that reads code the way your English teacher reads sentences — understanding structure, not just words.

```
Code:        def hello(name):        return f"Hi {name}"
                    │                      │
                    ▼                      ▼
Tree-sitter:  FunctionDef(name="hello")   ReturnStatement()
                    │
                    ▼
Our code:     "Found 'hello' at lines 1-2, it's a function"
```

### Supported Languages

| Language | What we look for |
|---|---|
| Python | `function_definition`, `class_definition` |
| JavaScript/TypeScript | `function_declaration`, `class_declaration`, `method_definition` |
| Go | `function_declaration`, `method_declaration`, `type_spec` |
| Rust | `function_item`, `impl_item`, `trait_item` |
| Java | `method_declaration`, `class_declaration`, `interface_declaration` |

Adding a new language? Just add 3 lines. That's it.

---

## Piece 2: Embeddings — The Fingerprint Maker

### Real Life Analogy

You have two recipes:
- "Grilled chicken with herbs"
- "Roasted poultry with spices"

A human knows these are similar. A computer doesn't — unless we convert them into **fingerprints** (numbers) that capture meaning.

```
"Grilled chicken"  →  [0.82, 0.15, 0.93, ...]
"Roasted poultry"  →  [0.79, 0.18, 0.88, ...]  ← close! similar meaning
"Chocolate cake"   →  [0.12, 0.95, 0.04, ...]  ← far away! different topic
```

### What Our Code Does

```python
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("all-MiniLM-L6-v2")

# Turn text into a list of 384 numbers
vector = model.encode("authenticate user with password")
# → [0.023, -0.156, 0.891, ...]  (384 dimensions)
```

**In plain English:** "Turn text into a numbered list where similar texts get similar numbers."

### Why This Matters

When someone asks: *"How do users log in?"*

We convert that question to numbers, then find the code chunks with the most similar numbers. That's **semantic search** — searching by meaning, not just keywords.

```
Question: "user login"
                    │
                    ▼
            [0.72, 0.15, ...]  ← question fingerprint
                    │
          ┌─────────┼─────────┐
          ▼         ▼         ▼
   "authenticate"  "register"  "calculate_total"
    [0.71, ...]    [0.34, ...]  [0.12, ...]
          │             │            │
       CLOSE          FAR          FAR AWAY
       (match!)     (no match)   (no match)
```

---

## Piece 3: Retrieval — The Search Engine

### Real Life Analogy

You're in a giant library with millions of books. You need to find the 5 most relevant books to answer your question.

You COULD read every book. Or you could use a **catalog system** that:
1. Stores every book's fingerprint
2. Compares your question's fingerprint to all books
3. Returns the top 5 matches

That's what ChromaDB does.

### How Storage Works

```python
# When we ingest a repo:
ingest_repo("my-project", "/path/to/code")

# Inside ChromaDB:
┌─────────────────────────────────────────────────────────┐
│  Collection: "my-project"                                │
│                                                         │
│  ID: "auth.py:10"                                       │
│  Document: "def authenticate(user, password): ..."      │
│  Vector: [0.023, -0.156, ...]                           │
│  Metadata: {file: "auth.py", start_line: 10, ...}       │
│                                                         │
│  ID: "auth.py:26"                                       │
│  Document: "def create_session(user): ..."              │
│  Vector: [0.045, -0.132, ...]                           │
│  Metadata: {file: "auth.py", start_line: 26, ...}       │
│                                                         │
│  ... (hundreds more chunks)                             │
└─────────────────────────────────────────────────────────┘
```

### How Search Works

```python
# When someone asks a question:
result = retrieve_and_answer("how does login work?", "my-project")

# What happens inside:
# 1. Convert question to vector: [0.72, 0.15, ...]
# 2. Compare to ALL stored vectors
# 3. Find top 5 most similar chunks
# 4. Send question + chunks to LLM
# 5. Return answer with citations
```

### The Contract (Important!)

This is the shared function between Person A and Person B. It will NEVER change without team discussion:

```python
def retrieve_and_answer(question: str, repo_id: str) -> dict:
    """
    Returns:
        {
            "answer": str,
            "citations": [{"file": str, "line_start": int, "line_end": int}, ...]
        }
    """
```

Person B builds everything that calls this. Person A builds everything inside it.

---

## Piece 4: Generation — The Writer

### Real Life Analogy

You're a writer. Your editor gives you:
- A question from a reader
- 5 relevant book pages

Your job: Read the pages, write an answer, mention which pages you used.

### What Our Code Does

```python
def generate_answer(question, chunks):
    context = format_chunks_for_llm(chunks)
    
    prompt = f"""
    Based on this code, answer the question.
    Cite sources using [file:line] format.
    
    Question: {question}
    
    Code context: {context}
    
    Answer:"""
    
    response = call_llm(prompt)  # OpenRouter, OpenAI, or Ollama
    return response
```

### Provider-Agnostic Design

We support three LLM providers. Pick one by changing `.env`:

| Provider | When to use |
|---|---|
| **OpenRouter** | One API key, access to 100+ models (best for starting) |
| **OpenAI** | If you have GPT-4o API credits |
| **Ollama** | Run models locally (privacy, no API cost) |

```python
# Same function, different backends:
LLM_PROVIDER=openrouter  →  calls OpenRouter API
LLM_PROVIDER=openai      →  calls OpenAI API
LLM_PROVIDER=ollama      →  calls local Ollama server
```

Change provider = 1 line in `.env`. Zero code changes.

---

## The Complete Flow

Let's trace a real query from start to finish:

```
Step 1: INGEST (one-time per repo)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

repo_path → chunking.py → [{text, file, line, symbol}, ...]
          → embeddings.py → [[0.023, ...], [0.045, ...], ...]
          → ChromaDB → stored in collection "my-project"

          Time: ~10 seconds for a 50-file repo


Step 2: ASK (every question)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━

"where is auth handled?"
          │
          ▼
    embeddings.py → [0.72, 0.15, ...]
          │
          ▼
    ChromaDB query → top 5 matching chunks
          │
          ▼
    generation.py → "Based on auth.py lines 10-25 and 26-38..."
          │
          ▼
    Return to user:
    {
        "answer": "Authentication happens in auth.py. The authenticate()
                   function at line 10 verifies credentials...",
        "citations": [
            {"file": "auth.py", "line_start": 10, "line_end": 25},
            {"file": "auth.py", "line_start": 26, "line_end": 38}
        ]
    }
```

---

## Error Handling (The "What Ifs")

We planned for edge cases:

| Scenario | What happens |
|---|---|
| Ask about repo that doesn't exist | Clear error: "Repository 'xyz' not ingested. Call ingest_repo() first." |
| Question has no relevant code | "No relevant code found for this question." |
| File type not supported (e.g., .txt) | Fixed-size chunk fallback (doesn't skip silently) |
| File can't be read (binary, permissions) | Skipped with warning, continues processing |
| No LLM API key set | Clear error: "LLM_API_KEY not set in environment" |
| Re-ingest same repo | No error — upsert handles duplicates |

---

## Project Map — Where Everything Lives

```
code-council/
├── backend/
│   ├── core/
│   │   ├── chunking.py       ← You are here (Person A)
│   │   ├── embeddings.py     ← You are here (Person A)
│   │   ├── retrieval.py      ← You are here (Person A)
│   │   └── generation.py     ← You are here (Person A)
│   ├── api/
│   │   └── main.py           ← Person B builds this (FastAPI)
│   ├── agents/               ← Person B builds this (Phase 3)
│   │   ├── roles.py
│   │   ├── orchestration.py
│   │   └── aggregator.py
│   └── requirements.txt      ← You + Person B
├── frontend/                 ← Person B builds this (React)
│   ├── src/
│   └── package.json
├── docs/
│   ├── build-checklist.md    ← Phase tracking
│   ├── explained/            ← You are reading it
│   └── pr-docs/              ← PR documentation
└── .env.example              ← Environment template
```

---

## Progress Tracker

```
██████ DONE          ░░░░░ NOT STARTED
░░░░░ IN PROGRESS

Phase 0  Setup          ████████████████████
Phase 1  RAG Core       ██████████░░░░░░░░░░   (Person A done, Person B not started)
Phase 2  Web App        ░░░░░░░░░░░░░░░░░░░░   (Waiting on Person B)
Phase 3  Multi-Agent    ░░░░░░░░░░░░░░░░░░░░
Phase 4  Visualization  ░░░░░░░░░░░░░░░░░░░░
Phase 5  Deployment     ░░░░░░░░░░░░░░░░░░░░
```

### Person A's status today:
- ✅ Built chunking (6 languages)
- ✅ Built embeddings (384-dim vectors)
- ✅ Built retrieval (ChromaDB + contract function)
- ✅ Built generation (3 LLM providers)
- ✅ Validated end-to-end on test repos
- ⏳ Waiting for LLM API key to test real answers
- ⏳ Waiting for Person B to complete Phase 1+2

### Person B's TODO:
- Build FastAPI `/ask` and `/ingest` endpoints
- Build React chat UI
- Connect UI to backend
- PR → merge to main

---

## Key Decisions We Made

| Decision | Choice | Why |
|---|---|---|
| Parser | tree-sitter | One library, 6+ languages, no version headaches |
| Embeddings | all-MiniLM-L6-v2 | Compatible with current transformers (jina broke) |
| Vector store | ChromaDB | Local, free, persistent, simple |
| LLM | Provider-agnostic | User picks their own provider/key |
| Architecture | Plain Python functions | No framework dependency = future CLI mode free |
| Frontend | React + Vite | Locked in tech stack |

---

## The One Sentence Summary

**You built a brain that reads code and finds answers. Person B is building the face (website) so users can actually talk to it.**

---

*Last updated: 2026-08-06*
*Next milestone: Person B completes Phase 1+2 (FastAPI + React)*
