# Project Proposal

**Course:** Artificial Intelligence (01CE0525)
**Team size:** 2
**Working title:** *(pick after core is working — options: RepoMind, CodeSage AI, CodeCouncil, GitBrain, ReviewRoom)*

## 1. Problem Statement

Developers and students frequently need to understand unfamiliar or large codebases quickly, and to evaluate whether a proposed code change is safe before merging it. Manually reading through a codebase to answer a question, or reviewing a change for security, performance, and architectural concerns, is slow and error-prone — especially for students or junior developers without a senior reviewer readily available.

## 2. Proposed Solution

A web-based AI assistant that:
1. Ingests a codebase and lets a user ask natural-language questions about it, returning grounded answers with exact file/line citations (Retrieval-Augmented Generation).
2. Optionally takes a proposed feature or code change and runs it past multiple specialized AI agents (e.g. Security, Performance, Architecture), each analyzing the change using retrieved context from the actual codebase. The agents' findings are aggregated into a final verdict, visualized as a discussion timeline.

This mirrors the retrieval + review techniques used in real developer tools (e.g. AI coding assistants), scoped down to a project of appropriate size for a semester and a 2-person team.

## 3. Objectives

1. Build a retrieval pipeline that represents codebase knowledge using function/class-aware chunking and vector embeddings (semantic knowledge representation).
2. Apply NLP techniques to process natural-language questions and generate grounded, cited answers.
3. Design a multi-agent system where independent AI agents reason over the same retrieved context from different perspectives and reach a combined verdict.
4. Build a usable web interface, including a visualization of the multi-agent discussion process.
5. Evaluate the system on real open-source codebases.

## 4. Mapping to Course Outcomes / Syllabus Units

| Syllabus Unit | Relevance |
|---|---|
| Unit 1 — Search & Production Systems | Retrieval ranking parallels heuristic search over candidate chunks; agent negotiation has conceptual overlap with adversarial/constraint-based reasoning |
| Unit 3 — Knowledge Representation & NLP | Core of the project — embeddings as knowledge representation, semantic retrieval, NLP-based question understanding and answer generation |
| Unit 4 — Game Playing & Planning | Multi-agent discussion structure (independent analysis → cross-agent review → final verdict) parallels multi-step planning and adversarial evaluation |
| Unit 5 — AI Applications & Mini Project | Python implementation, use of ML/AI tooling (embedding models, vector databases, LLM APIs), real-world application development |

*Note for report/viva:* Retrieval-Augmented Generation (RAG) is a modern industry technique not explicitly named in the textbook, but it is built entirely from the knowledge representation and NLP concepts covered in Unit 3 — this project applies those concepts in a current, practical form.

## 5. Scope

**In scope:**
- Codebase ingestion (single repo at a time), AST-based chunking, vector embeddings, retrieval
- Question-answering with citations
- 2-3 role-based agents producing a verdict on a proposed change, with a capped discussion structure (not open-ended)
- Web interface (chat + verdict visualization)
- Testing against 2-3 real open-source repositories

**Out of scope (this semester):**
- PDF/document ingestion (may revisit if time allows)
- Fine-tuning any model (using pretrained LLMs via API only)
- Multi-repo or cross-repo analysis
- User authentication / multi-user accounts

## 6. Tools & Technology

- **Backend:** Python, FastAPI
- **Frontend:** React
- **Embeddings:** sentence-transformers (local, no API cost)
- **Vector store:** ChromaDB
- **LLM:** Gemini API (pretrained, no fine-tuning)
- **Agent orchestration:** custom Python logic (no external framework), to keep the system fully explainable
- **Deployment:** Render/Railway (backend), Vercel (frontend)

## 7. Expected Outcome

A working, deployed web application demonstrating a complete RAG pipeline over real codebases and a multi-agent verdict system with visualization, evaluated on at least two real open-source repositories.
