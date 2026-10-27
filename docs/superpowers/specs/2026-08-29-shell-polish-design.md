# Design — CodeCouncil App Shell Polish (Minimalist / Editorial)

**Date:** 2026-08-29
**Status:** Approved by user — demo locked on `slate-dark` (obsidian) palette
**Scope:** App shell only (visual polish). No feature work, no backend, no API changes.
**Demo:** `frontend/_demo/shell.html` (interactive, all states, all palettes)

## 1. Goal

Restyle the CodeCouncil React app shell — `Header`, `Sidebar`, and the layout
grid — to feel minimalist / editorial. After the change, the shell should look
intentional and premium without the user touching a single feature. Inner views
(ChatView, ReviewView, ReviewTimeline, RepoIngestModal) keep their current
markup and behavior; only the wrapper around them changes.

**Not in scope:** new tabs, new state, new API calls, dark-mode logic rewrite,
ChatView/ReviewView markup changes.

## 2. Visual language (LOCKED)

**Final palette: `slate-dark` (obsidian).** The three other palettes
(`terracotta`, `slate`, `graphite`) were previewed in the demo for comparison
and are dropped from the spec — only `slate-dark` ships.

### Palette tokens
- **Background:** `#0B1215` (obsidian — deep blue-black, the dominant surface)
- **Surface (raised):** `#141C20` (topbar, sidebar, review form, message bubbles)
- **Text (primary):** `#E8E6E0` (warm off-white)
- **Text (muted):** `#8A857A` (warm grey)
- **Hairline border:** `rgba(232, 230, 224, 0.08)`
- **Strong border:** `rgba(232, 230, 224, 0.18)`
- **Hover tint:** `rgba(232, 230, 224, 0.04)`
- **Accent — slate-blue (active / primary action):** `#6B8FB0`
- **Accent — slate-blue soft (selected chip bg, toggle active):** `rgba(107, 143, 176, 0.18)`
- **Accent — teal (health / ok / success):** `#7AAAA6`
- **Accent — teal soft:** `rgba(122, 170, 166, 0.16)`
- **Accent — warm gold (warn / medium risk / revised):** `#C9A24F`
- **Accent — muted red (error):** `#C46A57`
- **Accent — muted red soft:** `rgba(196, 106, 87, 0.16)`
- `color-scheme: dark`

### Typography (unchanged from initial draft)
- **Display (wordmark, section labels):** `Fraunces` (serif, semibold), tight tracking
- **UI (body, buttons, inputs):** `Inter` (sans, regular/medium)
- **Mono (repo name, meta):** `JetBrains Mono`
- Loaded from Google Fonts via `<link>` in `frontend/index.html`

### Surface treatment (unchanged)
- Flat panels, separated by 1px hairline borders
- 2-3px max border-radius on inputs and buttons
- No drop shadows, no card-on-card stacking in the shell

### Spacing (unchanged)
- 24-32px outer gutters
- 16px internal padding in panels
- 12px between repo rows, 20px between section groups

### Motion (unchanged)
- 120ms ease-out for hover
- 200ms ease-out for tab/active state transitions
- No springs, no bouncy easings, no scroll-linked effects in the shell

### Theme toggle behavior
- Existing light/dark toggle in `App.jsx` is preserved.
- `slate-dark` IS the dark theme; selecting it forces `color-scheme: dark`.
- If the user keeps `slate-dark` as the only brand palette in prod, the
  light/dark toggle still works on the OTHER palette contexts (none in v1) or
  can be repurposed to swap obsidian against a future light variant.

## 3. Header

### Markup intent
A single horizontal hairline-bordered row with the structure:

```
[menu]  CodeCouncil  |  Ask · Review  ··········  repo: <name>  ☀/☾
```

### Concrete changes from current
- **Wordmark:** replace the current `CC` mark and small text with one
  `CodeCouncil` wordmark in `Fraunces` semibold. (Remove or keep the existing
  sidebar mark — see Sidebar section.)
- **Tab switcher:** text-only. Active tab = 2px solid clay underline; inactive
  = 1px dotted grey underline. No background fills, no pill shape.
- **Repo meta:** right-aligned, lowercase, 11px Inter. The repo name itself in
  `JetBrains Mono`. Use an existing dot separator or just whitespace.
- **Theme toggle:** two-character switch (`☀ ☾`), positioned in the header
  right cluster, no button chrome.
- **Mobile (<=720px):** tab switcher hidden; the menu button stays. Tab
  navigation moves into the existing slide-in sidebar (no new component).

### Component file
- `frontend/src/components/Header.jsx` — small markup edits only; the
  `Header` function signature stays identical
- `frontend/src/components/Header.jsx` keeps the same `activeTab`,
  `setActiveTab`, `activeRepo`, `onMenu` props

## 4. Sidebar

### Brand block (top)
- `CodeCouncil` in `Fraunces` semibold, ~22px
- Subtitle in 11px Inter uppercase, tracked-out: `AI CODEBASE INTELLIGENCE`
- Hairline divider beneath

### Repositories section
- Section label: 10px uppercase tracked-out Inter: `REPOSITORIES`
- Each repo is a flat row — no card, no border, no background
- Active repo: 2px left rule in clay + bold weight + filled folder icon
- Hover (inactive): subtle background tint `rgba(20,19,15,0.04)` (light) /
  `rgba(242,239,231,0.04)` (dark)
- Spacing: 12px between rows, 8px row internal padding

### Index Repository button
- Ghost: text only with a small `+` glyph
- Sits at the bottom of the repo list
- On click, expands inline (existing pattern — just restyle the form below)

### Ingest form
- Flat, full-width inputs with bottom-border-only style (no boxed inputs)
- Source-type tabs: two text links separated by `·` (`github · local`)
- Submit button: solid clay pill, single line, full width
- Error / success feedback: 12px text, sage for ok, muted red for error
- Close (`×`) link in 12px uppercase tracked-out

### Footer of sidebar
- Health indicator: `● operational` or `● offline` in 11px Inter, sage or
  muted red respectively
- No health icon — single colored dot + word

### Theme toggle
- Top-right of sidebar header, OR moved to the Header right cluster (pick
  one during implementation; recommendation: header, since it's app-level)

### Component file
- `frontend/src/components/Sidebar.jsx` — markup restyle, no logic change
- The `Sidebar` function signature stays identical
  (`repos, activeRepo, onSelectRepo, isHealthy, theme, onSetTheme`)

## 5. Layout grid

- `App.jsx` main wrapper:
  - Desktop: `grid-template-columns: 260px 1fr`
  - Mobile (<=720px): `1fr`; sidebar slides over via `transform: translateX`
    (existing behavior — just ensure the restyle still works)
- Header spans full width above
- Main content: 48px horizontal padding on desktop, 20px on mobile
- Vertical rhythm in the main area stays whatever it currently is

## 6. Files touched

| File | Change |
|---|---|
| `frontend/src/components/Header.jsx` | Markup restyle; props unchanged |
| `frontend/src/components/Sidebar.jsx` | Markup restyle; props unchanged |
| `frontend/src/App.jsx` | Confirm wrapper classes match new CSS; no functional change |
| `frontend/src/index.html` | Add Google Fonts `<link>` for Fraunces + Inter |
| `frontend/src/styles/*.css` (wherever the shell rules live — TBD) | Replace topbar / sidebar / brand / repo-item / add-repo-form rules |

CSS file path to be confirmed during implementation. All shell-class edits
should be CSS-only — no JSX class-name changes that break other components.

## 7. Risks

**Low.** This is a CSS-driven restyle with no logic, no API, no state changes.
Worst case = revert the CSS file via `git checkout`.

**Concerns to watch:**
- Existing component class names in `Header.jsx` and `Sidebar.jsx` may collide
  with other CSS rules. Use `grep` before edits; prefer scoping new rules with
  `.topbar` / `.sidebar` parents.
- Theme vars must stay compatible — the existing `theme` / `onSetTheme` props
  and CSS variables should continue to work; we only redefine the values.
- Font load should be non-blocking; use `font-display: swap`.

## 8. Process (per user instruction)

1. **Plan** — this document (review and approve)
2. **HTML demo** — build a static HTML/CSS mock of the restyled shell in a
   throwaway file (e.g. `frontend/_demo/shell.html`), no JSX, no app changes
3. **User reviews demo** — if user likes it, proceed; if not, iterate
4. **Real changes** — apply the restyle to actual components and CSS
5. **No commit, no push** until user explicitly approves the real change

## 9. Out of scope (deliberately)

- No new components, no new tabs, no new state, no new API calls
- No change to ChatView / ReviewView / ReviewTimeline / RepoIngestModal markup
- No light/dark logic rewrite — only visual restyle, theme vars stay compatible
- No backend changes
- No accessibility regressions — keep keyboard nav, ARIA labels, focus rings
