# Person A Draft Notes — Chunking & Retrieval Decisions

## 1) Why AST chunking instead of fixed-size text windows
- Function/class-level chunks preserve semantic boundaries and produce better retrieval precision for code questions.
- Line-range metadata gives exact citations in responses and supports explainable answers.
- Fallback line-window chunking is kept for unknown file types so ingestion remains resilient.

## 2) Nested symbols and why they matter
- Nested functions/methods are now indexed as independent chunks.
- This improves answers for questions about helper closures or class-internal behavior that previously got buried inside larger parent chunks.

## 3) Basic import resolution strategy
- Python chunks now include lightweight resolved import hints (alias to module target), e.g. `np -> numpy`.
- Resolved import hints are prepended to chunk text so embedding space captures external dependency context.
- This is intentionally conservative and static (no runtime import execution), reducing risk and complexity.

## 4) Retrieval and storage constraints
- Chunk IDs are normalized to avoid Windows drive-letter colon issues.
- ChromaDB path is anchored to backend directory for cwd-independent behavior.
- Ingestion now supports remote clone caching with:
  - host allowlist controls
  - refresh-vs-reuse cache policy
  - stale-origin replacement

## 5) Tradeoffs and next iteration ideas
- Current import resolution is Python-only and intentionally basic.
- Next iterations can add:
  - local-file symbol resolution across modules
  - language-specific import resolvers (TypeScript/Java)
  - hybrid ranking (dense embedding + lexical reranking)
  - repository-size aware chunk filtering
