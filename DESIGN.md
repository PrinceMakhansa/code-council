# Design System - CodeCouncil Minimalist Monochromatic Dark UI

<!-- impeccable:design-schema 1 -->

## Platform

Web Application (Desktop & Mobile Responsive)

## Color Palette

- **Canvas Background:** `--bg: #09090b` (Deep matte zinc)
- **Surface Elevation:** `--surface: #121215`, `--elevated: #18181b`
- **Interactive Hover:** `--hover: #222226`
- **Hairline Borders:** `--border: #27272a`, `--border-md: #3f3f46`
- **Text Hierarchy:**
  - Primary: `#f4f4f5` (High-contrast white-zinc)
  - Secondary: `#a1a1aa` (Muted gray)
  - Tertiary / Monospace labels: `#71717a` (Subdued gray)

### Status & Agent Roles (Muted, Understated Accents)
- **Approved / Online:** `--ok: #4ade80`, `--ok-bg: rgba(74, 222, 128, 0.12)`
- **Concerned / Warning:** `--warn: #fbbf24`, `--warn-bg: rgba(251, 191, 36, 0.12)`
- **Flagged / Error:** `--bad: #f87171`, `--bad-bg: rgba(248, 113, 113, 0.12)`

## Typography

- **UI Sans:** `Geist Sans` (11px, 12px, 13.5px, 18px, 24px)
- **Code & Citations Mono:** `Geist Mono` (10.5px, 11px, 12px) with tabular numbers

## Layout & Components

- **Sidebar (260px):**
  - Brand header with `CC` badge
  - Ingested repository tree with active states
  - Repository ingestion form (GitHub URL or Local Path)
  - Live backend health status indicator (`/health`)
  - Dark / Light theme toggle
- **Top Bar (52px):**
  - Segmented workspace mode toggle (`Q&A Chat` vs `Council Review`)
  - Active repository indicator pill
  - Mobile hamburger trigger
- **Q&A Chat View:**
  - Natural language questions to `/ask`
  - Assistant answers with verified file & line citations
  - One-click copy answer action
  - Loading skeleton state
- **Council Review View:**
  - Change description input
  - 3 Agent cards (Security 🛡️, Performance ⚡, Architecture 🧊)
  - Round 1 (Initial analysis) & Round 2 (Cross-review revision)
  - Final aggregated council verdict (`APPROVED` / `NEEDS CHANGES`)
