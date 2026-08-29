# PR: Astryx Hybrid Adoption — Pass 1

**Author:** Person B
**Date:** 2026-08-23
**Branch:** uncommitted at time of writing (controller assigns branch on merge)

## What this adds

First slice of the hybrid adoption decided 2026-08-23: Astryx Design primitives are used for interactive controls (tabs, dialog, inputs), while the existing cc design system keeps full visual authority via cascade layers and a token bridge. No framework wrapper — plain React components importing `@astryxdesign/core` directly.

### Files

| File | Purpose |
|---|---|
| `frontend/src/lib/astryx.css` | **Created.** Layered imports (`reset` -> `astryx-base` -> `cc-overrides`) + token bridge mapping Astryx tokens onto cc vars |
| `frontend/src/components/Header.jsx` | **Converted.** Hand-rolled tab nav -> Astryx `TabList`/`Tab` (keyboard nav, roving tabindex from the library) |
| `frontend/src/components/MagneticButton.jsx` | **Converted.** No longer renders its own `<button>`; now a `<span>` magnetic wrapper so an Astryx `Button` can live inside it |
| `frontend/src/components/RepoIngestModal.jsx` | **Converted.** Custom modal markup -> Astryx `Dialog`/`DialogHeader`, `TextInput`, `SegmentedControl`, `Button` |
| `frontend/index.html` | Added `data-astryx-theme="neutral"` on `<html>` |
| `frontend/src/main.jsx` | Import `./lib/astryx.css` before `./index.css` (order guarantees cc wins) |
| `frontend/src/index.css` | One rule added: `.magnetic-submit { display: inline-flex; }` (span wrapper broke flex layout) |
| `frontend/package.json` | Three pinned dependencies (below), plus lockfile |

### Dependencies (exact pins)

- `@astryxdesign/core@0.4.6`
- `@astryxdesign/theme-neutral@0.4.6`
- `@stylexjs/stylex@0.19.0` — peer dependency of core; **never imported by our source** (verified: zero matches for `stylex` across `src/**/*.jsx` and `src/**/*.css`)

## Why hybrid

Decision made 2026-08-23: adopt Astryx primitives for behavior/accessibility-heavy components instead of a full rebrand. The cc look stays; Astryx supplies the hard-to-get-right parts (focus management, keyboard interaction, ARIA wiring).

- Spec: `.docs/superpowers/specs/2026-08-23-astryx-hybrid-adoption-design.md`
- Plan: `.docs/superpowers/plans/2026-08-23-astryx-hybrid-adoption.md`

## Integration architecture

`src/lib/astryx.css` declares `@layer reset, astryx-base, cc-overrides` once up top, then pulls the libraries' stylesheets into those layers via `@import ... layer(...)`. Because unlayered rules always beat layered ones, the unlayered `index.css` overrides anything from Astryx without specificity fights. Inside `cc-overrides`, every Astryx color/radius/font-family token with a sensible cc counterpart is remapped through `var()` indirection onto existing cc variables, so both themes resolve automatically from one set of lines. Selectors bind at `[data-astryx-theme]` (set on `<html>` in `index.html`) alongside `[data-theme="dark"]`/`[data-theme="light"]` fallbacks, matching where the neutral theme actually defines its tokens.

## Validated

- `npm run lint` (oxlint): clean, exit code 0
- `npm run build` (vite 8.2.1): success, exit code 0, 4675 modules
- Bundle sizes: JS 471.29 kB (145.78 kB gzip), CSS 189.06 kB (33.40 kB gzip), index.html 0.80 kB, Geist woff2 fonts ~152 kB total
- Headless smoke: dev server up, `GET http://localhost:5173` -> HTTP 200, server stopped cleanly
- Built bundle spot-checks:
  - `@layer cc-overrides{...}` declarations survive minification (present in emitted CSS)
  - Dialog + TabList runtime chunks present in emitted JS (`TabListContext`, tab hooks, dialog refs)
  - Token bridge var (`--color-background-body`) and `[data-astryx-theme]` selectors present in emitted CSS
  - No `stylex` string anywhere under `frontend/src`

## Not yet tested (remaining for human)

- Visual pass both themes (dark/light) on all views: Chat, Review, timeline, header tabs
- Modal behavior: focus trap correctness, Esc-to-close, backdrop click
- Tab keyboard navigation: arrow keys, Home/End, roving tabindex
- Reduced-motion: magnetic effect and GSAP animations disabled under `prefers-reduced-motion`
- Actual ingest flow end-to-end against a running backend

## Known follow-ups

**DECISION RECORDED 2026-08-23 — modal stays unwired.** A follow-up PR will wire the converted `RepoIngestModal` into `Sidebar.jsx`, replacing its duplicate inline ingest flow (`handleIngest` at Sidebar.jsx:21). While wiring, revisit:

- magnet disabled-while-loading during ingest
- success-timeout-after-manual-close interaction
- inline styles -> classes
- dead `.add-repo-*` cleanup if orphaned then

2. **`MagneticButton` is transitively unreachable** — its only consumer is `RepoIngestModal` (line 99), which itself is unmounted anywhere. Resolves automatically once the wiring above lands.

Also applied on this branch (fix wave, pre-merge review):

- Bridge-comment correction in `frontend/src/lib/astryx.css` — comment falsely claimed dark values were the default; both override blocks actually carry identical `var()` indirections resolved at point-of-use.
- Dead `.tab-btn` / `.tab-btn.active` / `.tab-indicator` rules removed from `frontend/src/index.css` (former item 3, done here instead of a follow-up).
- Dialog backdrop-dismiss blocking: `purpose="form"` added to the `Dialog` in `RepoIngestModal.jsx` (Esc still closes; backdrop click no longer dismisses).

## Rollback notes

Revert is fully additive — no shared state:

1. Delete `frontend/src/lib/astryx.css`
2. Remove the `import './lib/astryx.css'` line from `frontend/src/main.jsx`
3. Revert `frontend/src/components/Header.jsx`, `MagneticButton.jsx`, `RepoIngestModal.jsx`
4. Remove `data-astryx-theme="neutral"` from `frontend/index.html`
5. Remove the three deps from `frontend/package.json` (+ regenerate lockfile)
6. Optional: drop `.magnetic-submit` rule from `index.css` (harmless orphan otherwise)
