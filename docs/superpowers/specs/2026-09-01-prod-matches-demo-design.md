# Design — Production Frontend Matches Demo (Slate / Slate-Dark Editorial)

**Date:** 2026-09-01
**Status:** Approved by user
**Scope:** Production React frontend only. Make the live app look like `frontend/_demo/shell.html`. No features, no backend, no API changes.
**Reference demo:** `frontend/_demo/shell.html` (the only source of truth for the final visual)
**Companion spec:** `docs/superpowers/specs/2026-08-29-shell-polish-design.md` (the 8-29 design that this implementation finally ships)

## 1. Goal

After this change, opening the production app and opening `_demo/shell.html` side-by-side should look the same product. Visual language: editorial / minimalist / slate or slate-dark, Fraunces + Inter + JetBrains Mono, hairline borders, no drop shadows, clay / slate-blue accent. Dark is the default; user can toggle to light.

**Not in scope:** new tabs, new state, new API calls, new components, agent pipeline changes, dependency removals, accessibility regressions.

## 2. Visual language (locked)

Token values are taken directly from `frontend/_demo/shell.html`. Do not improvise.

### Light — `slate` (`data-theme="light"`)
- `--bg: #F7F4EE`
- `--surface: #FBF8F2`
- `--text: #14130F`
- `--text-muted: #5A574E`
- `--border: rgba(20, 19, 15, 0.08)`
- `--border-strong: rgba(20, 19, 15, 0.16)`
- `--hover: rgba(20, 19, 15, 0.04)`
- `--clay: #4A6B8A`
- `--clay-soft: rgba(74, 107, 138, 0.14)`
- `--sage: #5C8A87`
- `--gold: #B8924A`
- `--error: #A24B3A`
- `color-scheme: light`

### Dark — `slate-dark` / obsidian (`data-theme="dark"`)
- `--bg: #0B1215`
- `--surface: #141C20`
- `--text: #E8E6E0`
- `--text-muted: #8A857A`
- `--border: rgba(232, 230, 224, 0.08)`
- `--border-strong: rgba(232, 230, 224, 0.18)`
- `--hover: rgba(232, 230, 224, 0.04)`
- `--clay: #6B8FB0`
- `--clay-soft: rgba(107, 143, 176, 0.18)`
- `--sage: #7AAAA6`
- `--sage-soft: rgba(122, 170, 166, 0.16)`
- `--gold: #C9A24F`
- `--error: #C46A57`
- `color-scheme: dark`

### Typography
- **Display** (wordmark, empty-state title, section labels, verdict): `Fraunces` 400/500/600
- **UI** (body, buttons, inputs): `Inter` 400/500/600
- **Mono** (repo name, citations, file paths, kbd, meta): `JetBrains Mono` 400/500
- Loaded via Google Fonts in `frontend/index.html` with `display=swap`. The existing `Geist Variable` / `Geist Mono Variable` packages can stay installed but are no longer used.

### Surface treatment
- Flat panels, 2-3px max border-radius
- Hairline borders (`--border` / `--border-strong`)
- No drop shadows, no card-on-card stacking

### Spacing
- 24-32px outer gutters in main area
- 16px internal padding in panels
- 12px between repo rows, 20px between section groups

### Motion
- 120ms ease-out for hover
- 200ms ease-out for tab / active-state transitions
- The existing GSAP sidebar + main fade-in (in `App.jsx`) is kept; respect `prefers-reduced-motion`
- No scroll-linked effects

### Theme behavior
- `dark` (slate-dark) is the default
- First visit: read `prefers-color-scheme`; on subsequent visits, read `localStorage` key `cc_theme` (`"light"` or `"dark"`)
- Toggle: `☀ / ☾` in the topbar right cluster (per the demo)
- Setting `data-theme` on `<html>` swaps the full token set; no other JS or CSS changes are required to switch themes

## 3. Header

### Structure
```
[menu]  CodeCouncil  |  Ask · Review  ··········  repo: <name>  ☀/☾
```

### Concrete changes
- **Wordmark:** single "CodeCouncil" wordmark in `Fraunces` semibold 20px, no "CC" mark tile in the header (the brand block in the sidebar carries the mark)
- **Tab switcher:** two text links — `Ask`, `Review`. Active = 2px solid clay underline; inactive = 1px dotted grey underline. No background fills, no pill shape
- **Repo meta:** right-aligned, lowercase, 11px Inter. The repo name itself in `JetBrains Mono`. Hidden on mobile (<=720px)
- **Theme toggle:** two-character switch `☀ ☾`, positioned in the header right cluster, no button chrome
- **Mobile (<=720px):** tab switcher hidden; the menu button stays. Tab navigation moves into the existing slide-in sidebar (no new component)

### Component file
- `frontend/src/components/Header.jsx` — markup restyle; props gain `theme, onSetTheme` (new) and keep `activeTab, setActiveTab, activeRepo, onMenu`
- Drop the `@astryxdesign/TabList` / `Tab` import

## 4. Sidebar

### Brand block (top)
- `CodeCouncil` in `Fraunces` semibold 22px
- Subtitle in 11px Inter uppercase, tracked-out: `AI CODEBASE INTELLIGENCE`
- Hairline divider beneath
- (The current `sidebar-mark` "CC" tile is removed — the wordmark stands alone)

### Repositories section
- Section label: 10px uppercase tracked-out Inter: `REPOSITORIES`
- Each repo is a flat row — no card, no border, no background
- Active repo: 2px left rule in clay + bold weight + filled folder icon
- Hover (inactive): subtle background tint `var(--hover)`
- Spacing: 12px between rows, 8px row internal padding

### Index Repository button
- Ghost: text only with a small `+` glyph
- Sits at the bottom of the repo list
- On click, expands inline into the form below

### Ingest form
- Flat, full-width inputs with bottom-border-only style (no boxed inputs)
- Source-type tabs: two text links separated by `·` (`github · local`)
- Submit button: solid clay pill, single line, full width
- Error / success feedback: 12px text, sage for ok, muted red for error
- Close (`×`) link in 10px uppercase tracked-out

### Footer of sidebar
- Health indicator: `● operational` or `● offline` in 11px Inter, sage or muted red respectively
- No health icon — single colored dot + word
- No theme switch here (it lives in the topbar)

### Component file
- `frontend/src/components/Sidebar.jsx` — markup restyle; props unchanged
- `RepoIngestModal.jsx` is removed from the prod render path. The file is kept in the repo for future use, but `App.jsx` no longer imports or renders it. As a result, the `@astryxdesign/Dialog`, `SegmentedControl`, `TextInput`, `Button` deps are no longer imported by the prod app; they stay in `package.json`.

## 5. Main area

### Layout grid
- `App.jsx` main wrapper: desktop `grid-template-columns: 260px 1fr`; mobile (<=720px) `1fr`; sidebar slides over via `transform: translateX` (existing `app-shell.nav-open` behavior)
- Header spans full width above
- Main content: 48px horizontal padding on desktop, 20px on mobile
- Chat max-width 720px, review max-width 52rem, both centered

### Chat view (Ask)
- **Empty state:** centered Fraunces 40px title "Ask <repo>", 15px muted subtitle, three pill chips: "How does ingestion work?", "What does the divide function do?", "Where is the Gemini call made?"
- **No-repository variant:** "No Repository Selected" + subtitle
- **User bubble:** surface bg, hairline border, 4px radius, 14px/1.6
- **Assistant bubble:** transparent bg, hairline border, 2px left rule in clay; muted red left rule if `isError`
- **Citations:** 10px uppercase tracked-out `Citations` label, each row `file · L4-L12` in JetBrains Mono
- **Loading:** "thinking ···" italic line
- **Input bar:** full-width input with bottom-border-only, footer row with `Press Enter to send · Shift+Enter for newline` and a clay pill `Send` button. Disabled until input has text and a repo is selected

### Review view (Review)
- **Subhead:** 13px muted, target repo in mono bold inline
- **Form:** surface panel, hairline border, 4px radius. Textarea flat with bottom-border-only. Footer: target meta in mono, clay pill `▶ Run Review`
- **Loading:** three skeleton cards (shimmer lines)
- **Empty:** three role rows (Security / Performance / Architecture) with icon, name, and 12px description
- **Verdict banner:** surface panel, 3px left rule (clay default, sage if APPROVED, gold if "needs changes", muted red if REJECT). `Council Verdict` 10px mono tag, large Fraunces 24px verdict label, summary in 13px, optional pills (agents completed / risks flagged / revised opinions)

### Timeline (`ReviewTimeline.jsx`)
- **Grid:** `agent | round 1 | round 2 | final verdict` columns. Each lane has icon + role name on the left, two opinion cells, and a right-side verdict panel that spans the lane rows
- **Each cell:** `Round N · <label>` mono 10px, risk badge (`risk: low|med|high`), status pill (`ok|warn|err`). Long opinions clamp to 3 lines with `Show more` / `Show less` toggle (already in place — kept)
- **Revised opinions:** left inset rule and a small "↺ revised" pill in gold
- **Final verdict:** bordered panel, duotone icon, `Final Verdict` mono tag, verdict text in Fraunces 16px semibold. Sage border when approved, gold when needs-changes
- **Mobile:** cells stack vertically inside a per-lane card; vertical dashed connectors replace horizontal

### App wrapper
- `App.jsx` keeps its `useGSAP` sidebar/main fade-in. The `app-shell` class stays (used by the mobile nav)
- `NoiseOverlay` import + `<NoiseOverlay />` render are removed
- `RepoIngestModal` import + render are removed
- `Header` now receives `theme, onSetTheme` so the toggle can live in the topbar

## 6. Files touched

| File | Change |
|---|---|
| `frontend/src/index.css` | Replace the `:root` and `[data-theme=…]` token blocks with the slate / slate-dark tokens from the demo. Rewrite shell, sidebar, chat, review, timeline rules. **Keep all current class names** (`app-shell`, `topbar`, `sidebar`, `repo-item`, `view-pane`, `msg-bubble`, `citation-pill`, `input-bar`, `verdict-banner`, `tl-*`, etc.) so no JSX className edits are required outside the listed Header/Sidebar/ChatView/ReviewView/ReviewTimeline changes. |
| `frontend/index.html` | Add Google Fonts `<link>` for Fraunces + Inter + JetBrains Mono (with `display=swap`). |
| `frontend/src/components/Header.jsx` | Drop `@astryxdesign/TabList` / `Tab` import. Render text-only underline tabs. Add `☀/☾` theme toggle in the right cluster. Accept `theme, onSetTheme` props (new). |
| `frontend/src/components/Sidebar.jsx` | New brand block (no "CC" mark tile), new repo rows (active left rule), inline ingest form, footer operational dot only. Drop the inline theme switch (it lives in the topbar). |
| `frontend/src/components/ChatView.jsx` | Empty state with title + 3 chips, message bubbles, citations, input bar — all recolored to new tokens. |
| `frontend/src/components/ReviewView.jsx` | Recolor subhead, form, verdict banner, role rows, skeleton. |
| `frontend/src/components/ReviewTimeline.jsx` | Recolor timeline cells, dashed connectors, revised state, final verdict panel. |
| `frontend/src/App.jsx` | Pass `theme, onSetTheme` to `Header`. Remove `NoiseOverlay` import + render. Remove `RepoIngestModal` import + render. |
| `frontend/src/components/RepoIngestModal.jsx` | Untouched (kept in repo, no longer imported). |
| `frontend/src/components/NoiseOverlay.jsx` | Untouched (kept in repo, no longer imported). |
| `docs/superpowers/specs/2026-08-29-shell-polish-design.md` | Append a "Status: shipped 2026-09-01" section recording the final token values, files actually touched, and any deviation from the original 8-29 spec. |

## 7. Risks

**Low.** This is a CSS + component-restyle PR with no logic, no API, no state changes, no schema changes. Worst case: `git checkout -- frontend/src/index.css frontend/src/components/*.jsx frontend/src/App.jsx frontend/index.html` to revert.

**Concerns to watch:**
- `index.css` is large (~1350 lines). The replacement must keep every current class name that any component still uses, so no JSX className edits are required outside the listed files
- `@astryxdesign/core` is still referenced by the dormant `RepoIngestModal`. Do not remove it from `package.json` — the modal file may be revived later
- Google Fonts: use `display=swap` so first paint isn't blocked
- `prefers-reduced-motion`: keep the existing `gsap.matchMedia()` guard around the sidebar fade-in
- Theme persistence: keep `localStorage` key `cc_theme` to avoid wiping existing user prefs

## 8. Verification

- `npm run lint` — must pass (oxlint)
- `npm run build` — must succeed; bundle still ships without the modal's chunk
- Manual: open the app in dev, walk the demo flows (select repo, ask, run review, ingest a new repo, switch theme, resize to mobile) and confirm each looks like the demo. If a screen drifts, fix inline before commit

## 9. Out of scope (deliberately)

- No new components, no new tabs, no new state, no new API calls
- No backend changes
- No agent pipeline / orchestration changes
- No dependency removals (keep `@astryxdesign/core` and friends in `package.json` for the dormant modal)
- No commit / push until the user explicitly approves after the change is visible
