# Review Timeline Visualization — Design (Phase 4, Person B)

**Date:** 2026-08-21
**Status:** Approved in session
**Scope:** Frontend-only. No backend changes. No new dependencies.

## Goal

Replace the flat agent-card list in `ReviewView` with a timeline/flow visualization showing each agent's Round-1 opinion, Round-2 revision (if any), and the final verdict — per `.docs/build-checklist.md` Phase 4.

## Approach (chosen)

Custom **agent-lane timeline**: pure React + CSS. Rejected React Flow (~120 KB dep, overkill for a fixed 3×2 structure) and a vertical stepper (loses per-agent comparison).

## Component Design

### Files

| File | Change |
|---|---|
| `src/lib/reviewHelpers.js` | NEW — shared `ROLE_META`, `normalizeAgent()`, `statusClass()` (moved from `ReviewView`) |
| `src/components/ReviewTimeline.jsx` | NEW — the visualization |
| `src/components/ReviewView.jsx` | EDIT — slim down; render `<ReviewTimeline result={result} />` |
| `src/index.css` | EDIT — add timeline styles; remove dead card styles |

### Layout (desktop ≥768px)

CSS grid, one row per agent, time flows left→right:

```
             ROUND 1                ROUND 2                 VERDICT
Security    [status+risk pill] ──▶ [status pill ·revised?] ─┐
Performance [status+risk pill] ──▶ [status pill ·revised?] ─┼──▶ [ APPROVED /
Architecture[status+risk pill] ──▶ [status pill ·revised?] ─┘     NEEDS CHANGES ]
```

- Grid columns: `[agent 150px] [r1 1fr] [r2 1fr] [verdict 170px]`
- Each lane is `display: contents` so its three cells align across lanes
- Dashed connectors between cells via `::after` pseudo-elements (no extra DOM)
- Verdict node spans all agent rows vertically, color-coded (`--ok` / `--warn`)

### Mobile (<768px)

Lanes stack vertically per agent (R1 above R2, vertical connectors); verdict renders full-width at the bottom.

### Cell anatomy

- Mono round label ("Round 1 · Initial" / "Round 2 · Revision")
- Status pill reusing `.approved/.concerned/.flagged` tokens; risk badge when ≠ none
- Opinion clamped to 3 lines; "Show more" toggle appears when opinion >180 chars (`aria-expanded`)
- **Revised chip** on Round-2 cells where `revised === true` (fallback: opinions differ)

## Data Contract

Consumes `/review` response shape from `backend/agents/agents.py:163`:

```json
{ "verdict": "...", "summary": "...",
  "agents": [{ "role": "...", "round1": {...}, "round2": {..., "revised": bool} }] }
```

`normalizeAgent()` keeps tolerating the legacy flat shape. Unknown roles fall back to a default icon.

## Interactions & Motion

- Expand/collapse clamped opinions (button, keyboard accessible)
- GSAP staggered entrance on new results — respects `prefers-reduced-motion` (existing pattern)
- No pan/zoom/drag; no listeners/intervals → minimal memory footprint

## Testing

1. `npm run lint` (oxlint) clean
2. Manual E2E vs live backend on flask repo with 3 different change descriptions (checklist done-criterion)
3. Edge cases: unchanged opinions, all-flagged, all-approved, unknown role fallback, mobile layout
