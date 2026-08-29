# Hybrid Astryx Adoption — Pass 1 (Ingest Modal + Header Tabs)

Date: 2026-08-23 · Status: approved design, pending implementation plan

## Goal

Adopt Meta's Astryx design system (`@astryxdesign/core`) for two hand-rolled widgets, keeping the
existing custom mission-control CSS token system as the source of visual truth. This pass proves
the integration pipeline on the smallest risky surface; wider adoption is a later decision.

## Background

- Current frontend: React 19.2 + Vite 8, plain-CSS token system (`index.css`, `[data-theme]`
  attribute), GSAP motion, Phosphor icons.
- Approved "mission control dark tech" redesign (2026-08-22) remains the visual direction; Astryx
  ships its own themes, so this integration **re-themes** Astryx components to our tokens rather
  than adopting a shipped look.
- Decision by Prince on 2026-08-23: hybrid scope = `RepoIngestModal` + `Header` tabs only.

## Approach (chosen)

CSS-variable bridge, no StyleX authoring. Explicit cascade-layer ordering guarantees the existing
unlayered `index.css` always overrides Astryx base styles, so current screens cannot regress.

Rejected alternatives:
- Full StyleX integration (`xstyle` everywhere): new build plugin + styling paradigm for a
  2-person team; overkill for two widgets.
- Copy patterns without installing: loses the accessible tested widgets, which is the point.

## Dependencies

```
npm i @astryxdesign/core @astryxdesign/theme-neutral @stylexjs/stylex
```

- `@stylexjs/stylex` is installed only because it is a peer dependency of core; we never import it.
- Pin exact versions (library is beta).
- No Vite config change. No `astryx init` CLI agent docs (repo has AGENTS.md conventions).

## CSS layering + token bridge

New file `src/lib/astryx.css`, imported in `main.jsx` before `index.css`:

```css
@layer reset, astryx-base, cc-overrides;
@import '@astryxdesign/core/reset.css' layer(reset);
@import '@astryxdesign/core/astryx.css' layer(astryx-base);
@import '@astryxdesign/theme-neutral/theme.css' layer(astryx-base);

@layer cc-overrides {
  :root,
  [data-theme="dark"] {
    /* map Astryx tokens onto existing cc vars */
  }
  [data-theme="light"] { /* same */ }
}
```

Bridge maps Astryx color/radius/font tokens to existing `--bg`, `--surface`, `--border`,
`--text*`, `--r-*`, `--font-*` variables under the existing `data-theme` attribute so the
dark/light toggle keeps working with no new theme state. Exact Astryx token names are read from
the installed `theme-neutral/theme.css` at implementation time (beta package; names not guessed
ahead of install).

## Component swaps

### RepoIngestModal.jsx

| Current | Becomes |
| --- | --- |
| Hand-rolled scrim/panel divs, manual `aria-modal` | `Dialog` + `DialogHeader` from `@astryxdesign/core/Dialog` (real focus trap, Esc close, scroll lock) |
| Two `<div class="field"><label/><input/></div>` | `Field` + `FieldLabel` + `TextInput` |
| GitHub/Local `role="tablist"` buttons | `SegmentedControl` (mode switch, not navigation) |
| Cancel / Index buttons | `Button` variants |
| MagneticButton wrapper | Kept, wrapping the submit `Button` so GSAP magnetism survives |

Error/success inline messages stay custom (`role="alert"`/`"status"` already correct).
All state logic (`sourceType`, ingest flow, derived repo id) unchanged.

### Header.jsx

- `.tab-switcher` buttons → `TabList` + `Tab` from `@astryxdesign/core/Tabs`, Phosphor icons kept
  inside tab labels.
- Props/API unchanged: `activeTab`, `setActiveTab`, `activeRepo`, `onMenu`.
- Menu button and repo meta text stay custom.

## Untouched

ChatView, ReviewView, ReviewTimeline lanes, Sidebar, NoiseOverlay, all GSAP setup/animations,
the full `index.css` token system.

## Risks & mitigations

- Beta library → exact-version pins; Astryx imports isolated to the two converted files plus
  `astryx.css` so rollback is one branch revert.
- Their reset could shift existing pages → mitigated by explicit layer order (unlayered
  `index.css` wins); verify chat/review views visually after install.
- Focus-trap/scrim behavior differs from hand-rolled version → acceptable; it is an improvement.

## Verification

1. `npm run lint` and `npm run build` clean.
2. Manual: open modal, Esc closes, tab cycles inside dialog, submit still ingests via mock/backend.
3. Both themes render correctly; header tabs keyboard-operable.
4. Reduced-motion respected (GSAP paths untouched).

## Non-goals this pass

- No ChatComposer/citation-chip swap (later pass if pipeline proves out).
- No Sidebar/SideNav migration.
- No StyleX-authored styles anywhere.
