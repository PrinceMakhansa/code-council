# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Software engineers, computer science students, and tech leads reviewing codebases, auditing pull requests, or onboarding onto unfamiliar repositories.

## Product Purpose

CodeCouncil is an AI-powered codebase understanding and multi-agent code review assistant. It allows developers to:
1. **Q&A Mode (RAG):** Ask natural-language questions about a repository and receive answers with precise file/line citations.
2. **Multi-Agent Review Mode:** Submit code changes or PR descriptions and receive an adversarial multi-agent debate (Security, Performance, Architecture) that debates for up to 2 rounds and issues a final synthesis verdict.

## Positioning

Unlike generic chatbots, CodeCouncil operates directly on AST-chunked semantic vector retrieval (ChromaDB + sentence-transformers) with zero-framework plain Python orchestration, combined with a multi-role agent council debate giving actionable, transparent verdicts with exact source code provenance.

## Operating Context

Web-based IDE companion interface designed for dark-room coding environments, terminal power users, and deep code review sessions. Fast, responsive, keyboard-navigable, with high data density and clear visual distinction between agent roles.

## Capabilities and Constraints

- **Backend:** Python, FastAPI, ChromaDB, Sentence-Transformers, raw Google Gemini API.
- **Frontend:** React (Vite), GSAP animations, Phosphor icons, slate dark and light design system.
- **Modes:** Dual-mode navigation: Q&A Chat with citations & Multi-Agent Council Review stream.
- **Repository Management:** Switch active ingested repos and inspect indexing status.

## Brand Commitments

- **Name:** CodeCouncil
- **Aesthetic Direction:** Slate dark and slate light technical IDE aesthetic with terminal-grade precision, monospace citations, crisp borders, high data density, and distinct agent role identities (Security in Amber, Performance in Mint, Architecture in Azure).
- **Tone:** Analytical, authoritative, precise, transparent.

## Evidence on Hand

- `backend/core/` (chunking, embeddings, retrieval, generation)
- `backend/agents/` (agent personas, debate orchestration)
- `backend/api/main.py` (FastAPI routes `/ask`, `/review`, `/ingest`, `/health`)
- `frontend/src/` (React application)

## Product Principles

1. **Source Provenance First:** Every answer and review claim must tie back to specific repository symbols, files, and line ranges.
2. **Distinct Agent Personas:** Security, Performance, and Architecture agents must have clearly differentiated perspectives and visual identities.
3. **High Data Density & Scannability:** No bloated empty cards or generic AI slop; compact, informative IDE panels with rich telemetry and crisp typography.
4. **Resilient Offline/Mock Fallbacks:** UI remains functional and informative even when local backend is booting or indexing.
