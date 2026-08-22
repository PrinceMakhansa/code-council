# UI Redesign — Mission Control (Prototype)

Date: 2026-08-22 · Status: approved direction, prototype stage

## Goal

Explore a bold new visual identity ("dark tech / mission control") as a standalone hi-fi HTML
prototype before porting the approved design into the React app. Prototype-first decision made
by Prince on 2026-08-22.

## Identity

- Base: near-black `#050508`, layered glass panels, hairline borders
- One electric accent family (cyan→violet) used sparingly for live/activity states
- Geist Sans for UI, Geist Mono for micro-labels/telemetry (matches existing fonts)
- Status glows for agent states (approved/warn/flagged), subtle grid backdrop
- Motion: staggered entrances, pulsing activity dots, animated verdict reveal — all reduced-motion safe

## Demo scope (single self-contained HTML file, no build step)

1. **Council Review** (hero screen) — agent lanes as telemetry columns (Round 1 → Round 2 → verdict),
   animated deliberation, glowing final-verdict node
2. **Chat Q&A** — answer stream with citation chips
3. **Ingest** — terminal-style indexing readout
4. **Shell** — sidebar + header carrying the new identity

## Constraints & portability

- Plain CSS + vanilla JS only in the prototype; design tokens defined as CSS custom properties
  named to map 1:1 onto the existing React `index.css` var system for a mechanical port later
- No backend calls — realistic mock data only
- Reduced-motion respected via `prefers-reduced-motion`

## Non-goals

- No changes to the React app in this stage
- No new dependencies for the eventual port (GSAP already present; React Flow rejected earlier)
