# Production Frontend Matches Demo (Slate / Slate-Dark Editorial) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the production React frontend look identical in style to `frontend/_demo/shell.html` — slate / slate-dark editorial palette, Fraunces + Inter + JetBrains Mono typography, hairline borders, clay / slate-blue accent.

**Architecture:** Token-first CSS rewrite in `frontend/src/index.css` (single source of truth for both themes), then mechanical component updates that adopt the new tokens and copy the demo's markup patterns. The `app-shell` mobile nav and GSAP sidebar/main fade-in are preserved. `RepoIngestModal` and `NoiseOverlay` are removed from the prod render path but their files stay in the repo.

**Tech Stack:** React 19, Vite 8, oxlint, `@phosphor-icons/react`, `@gsap/react`, `gsap`, Google Fonts (Fraunces, Inter, JetBrains Mono via `<link>` in `frontend/index.html`).

**Reference demo:** `frontend/_demo/shell.html` — every token, font, and component pattern comes from this file. When in doubt, copy the demo.

**Spec:** `docs/superpowers/specs/2026-09-01-prod-matches-demo-design.md`

## Global Constraints

- Token values are taken verbatim from `frontend/_demo/shell.html` (sections `[data-theme="dark"]` and `[data-theme="light"]` in the `:root` block of the demo's `<style>`).
- Typography stacks: `Fraunces` (display), `Inter` (UI), `JetBrains Mono` (mono). Loaded from Google Fonts with `display=swap` via `<link>` in `frontend/index.html`.
- All current CSS class names must be preserved: `app-shell`, `nav-scrim`, `topbar`, `menu-btn`, `tab-switcher`, `topbar-meta`, `sidebar`, `sidebar-brand`, `sidebar-repos`, `repo-item`, `add-repo-btn`, `add-repo-form`, `sidebar-footer`, `status-pill`, `status-dot`, `view-pane`, `chat-area`, `empty-state`, `msg-row`, `msg-bubble`, `msg-label`, `citations-block`, `citation-pill`, `input-bar`, `input-bar-inner`, `chat-input`, `input-hint`, `review-area`, `review-sub`, `review-form`, `verdict-banner`, `verdict-tag`, `verdict-title`, `verdict-summary`, `tl-board`, `tl-lane`, `tl-cell`, `tl-r1`, `tl-r2`, `tl-opinion`, `tl-toggle`, `tl-revised`, `tl-verdict`, `inline-msg`, `field`, `btn-primary`, `btn-ghost`, `skip-link`. Existing JSX in `ChatView.jsx`, `ReviewView.jsx`, `ReviewTimeline.jsx` references these — do not rename them.
- Theme persistence: `localStorage` key `cc_theme`; first-visit fallback is `prefers-color-scheme`.
- The `prefers-reduced-motion` guard inside `App.jsx`'s `useGSAP` block is preserved as-is.
- Do not remove `@astryxdesign/core` from `package.json` — `RepoIngestModal.jsx` is kept (dormant) and still imports it.
- No backend changes. No new components. No new API calls. No new state. No commit/push until the user explicitly approves.
- Work on a feature branch off `main` (e.g. `feature/prod-matches-demo`); merge via PR.

---

## File structure

| File | Role |
|---|---|
| `frontend/index.html` | Adds Google Fonts `<link>` for Fraunces + Inter + JetBrains Mono (with `display=swap`). |
| `frontend/src/index.css` | Single source of truth for the slate / slate-dark token system and every component rule. Replaces the current zinc / charcoal token system. |
| `frontend/src/components/Header.jsx` | Renders the topbar: menu button, "CodeCouncil" wordmark (Fraunces), text-only underline tabs (no `@astryxdesign/TabList`), repo meta, and the `☀ / ☾` theme toggle. New props: `theme`, `onSetTheme`. |
| `frontend/src/components/Sidebar.jsx` | Renders the brand block, repo list, inline ingest form, and operational-dot footer. No inline theme switch. Existing props unchanged. |
| `frontend/src/components/ChatView.jsx` | Existing JSX; empty state upgraded to "title + 3 chips", bubbles + citations + input bar adopt new tokens. |
| `frontend/src/components/ReviewView.jsx` | Existing JSX; subhead, form, verdict banner, role rows, skeleton adopt new tokens. |
| `frontend/src/components/ReviewTimeline.jsx` | Existing JSX; cells, connectors, revised state, final verdict panel adopt new tokens. |
| `frontend/src/App.jsx` | Passes `theme`, `onSetTheme` to `Header`. Removes `NoiseOverlay` and `RepoIngestModal` imports + renders. Keeps the `useGSAP` sidebar/main fade-in. |
| `frontend/src/components/RepoIngestModal.jsx` | Untouched. No longer imported. |
| `frontend/src/components/NoiseOverlay.jsx` | Untouched. No longer imported. |
| `docs/superpowers/specs/2026-08-29-shell-polish-design.md` | Append a "Status: shipped 2026-09-01" section recording the final token values, files actually touched, and any deviation from the original 8-29 spec. |

---

## Task 1: Tokens, typography, fonts link, App.jsx wiring

**Files:**
- Modify: `frontend/index.html`
- Modify: `frontend/src/index.css` (token blocks + typography + global resets only; component rules come in later tasks)
- Modify: `frontend/src/App.jsx` (pass `theme`, `onSetTheme` to `Header`; remove `NoiseOverlay` and `RepoIngestModal` imports + renders)
- Modify: `frontend/src/components/Header.jsx` (accept new props; render only the basic structure — styling filled in by `index.css` rules in Task 2)
- Modify: `frontend/src/components/Sidebar.jsx` (drop the inline theme switch; existing props unchanged)

**Interfaces:**
- Consumes: nothing from earlier tasks
- Produces:
  - `<html data-theme="dark">` (or `"light"`) drives every color via CSS variables
  - `Header({ activeTab, setActiveTab, activeRepo, onMenu, theme, onSetTheme })` — gains two new props
  - `Sidebar({ repos, activeRepo, onSelectRepo, isHealthy })` — drops `theme`, `onSetTheme`
  - CSS variables defined on `:root` and `[data-theme="light"]` / `[data-theme="dark"]`

- [ ] **Step 1: Branch off main and confirm the demo is up to date**

```bash
git checkout main
git pull origin main
git checkout -b feature/prod-matches-demo
```

Expected: branch created, working tree clean.

- [ ] **Step 2: Add Google Fonts links to `frontend/index.html`**

Open `frontend/index.html`. In the `<head>`, add (just before the closing `</head>` or before any existing `<script type="module" src="/src/main.jsx">`):

```html
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap"
      rel="stylesheet"
    />
```

Save. Do NOT delete the existing `<title>`, `<meta name="viewport">`, or `<script type="module">` — they stay.

- [ ] **Step 3: Replace the token blocks at the top of `frontend/src/index.css`**

Open `frontend/src/index.css`. Replace the entire `:root, [data-theme="dark"] { ... }` block (currently lines 6-53) and the `[data-theme="light"] { ... }` block (currently lines 55-86) with the following token system. Keep the rest of the file untouched for now.

```css
:root,
[data-theme="dark"] {
  color-scheme: dark;

  --bg: #0B1215;
  --surface: #141C20;
  --text: #E8E6E0;
  --text-muted: #8A857A;
  --border: rgba(232, 230, 224, 0.08);
  --border-strong: rgba(232, 230, 224, 0.18);
  --hover: rgba(232, 230, 224, 0.04);

  --clay: #6B8FB0;
  --clay-soft: rgba(107, 143, 176, 0.18);
  --sage: #7AAAA6;
  --sage-soft: rgba(122, 170, 166, 0.16);
  --gold: #C9A24F;
  --gold-soft: rgba(201, 162, 79, 0.16);
  --error: #C46A57;
  --error-soft: rgba(196, 106, 87, 0.16);

  --font-display: "Fraunces", Georgia, serif;
  --font-ui: "Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;

  --r-sm: 4px;
  --r-md: 4px;
  --r-lg: 6px;

  --ease: cubic-bezier(0.2, 0.8, 0.2, 1);
  --dur: 180ms;

  --z-scrim: 20;
  --z-sidebar: 30;
  --z-modal: 40;
  --z-skip: 50;
}

[data-theme="light"] {
  color-scheme: light;

  --bg: #F7F4EE;
  --surface: #FBF8F2;
  --text: #14130F;
  --text-muted: #5A574E;
  --border: rgba(20, 19, 15, 0.08);
  --border-strong: rgba(20, 19, 15, 0.16);
  --hover: rgba(20, 19, 15, 0.04);

  --clay: #4A6B8A;
  --clay-soft: rgba(74, 107, 138, 0.14);
  --sage: #5C8A87;
  --sage-soft: rgba(92, 138, 135, 0.14);
  --gold: #B8924A;
  --gold-soft: rgba(184, 146, 74, 0.14);
  --error: #A24B3A;
  --error-soft: rgba(162, 75, 58, 0.12);
}
```

Save. The old `--inv-bg`, `--inv-text`, `--accent`, `--accent-2`, `--accent-soft`, `--ok`, `--ok-bg`, `--warn`, `--warn-bg`, `--bad`, `--bad-bg`, `--shadow`, `--inset`, `--font-sans` (was Geist), `--font-mono` (was Geist Mono), `--elevated`, `--hover` (zinc token) variables are gone. `--font-mono` is now redefined as JetBrains Mono.

- [ ] **Step 4: Update global resets to use the new tokens**

In the same file `frontend/src/index.css`, replace the `*` reset block (currently lines 88-94) with no change, then update the body / `#root` / `button` / `input` / `textarea` / `code, pre, kbd` rules. Specifically:

Replace the `body { ... }` block (currently lines 100-110) with:

```css
body {
  font-family: var(--font-ui);
  background: var(--bg);
  color: var(--text);
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
  overflow: hidden;
  height: 100dvh;
  transition: background var(--dur) var(--ease), color var(--dur) var(--ease);
}
```

Replace the `button { ... }` block (currently lines 118-124) with:

```css
button {
  font-family: var(--font-ui);
  cursor: pointer;
  border: none;
  background: none;
  color: inherit;
  font-size: inherit;
  letter-spacing: inherit;
}
```

Replace the `input, textarea { ... }` block (currently lines 131-139) with:

```css
input,
textarea {
  font-family: var(--font-ui);
  background: transparent;
  color: var(--text);
  border: 0;
  border-bottom: 1px solid var(--border-strong);
  border-radius: 0;
  padding: 6px 0;
  outline: none;
  transition: border-color 120ms ease-out;
}
```

Replace the `input::placeholder, textarea::placeholder { ... }` (currently lines 141-144) with:

```css
input::placeholder,
textarea::placeholder {
  color: var(--text-muted);
  opacity: 0.6;
}
```

Replace the `input:focus-visible, textarea:focus-visible { ... }` (currently lines 146-150) with:

```css
input:focus-visible,
textarea:focus-visible {
  border-bottom-color: var(--clay);
  box-shadow: none;
}
```

Replace `:focus-visible` (currently lines 152-155) with:

```css
:focus-visible {
  outline: 2px solid var(--clay);
  outline-offset: 2px;
}
```

Replace `code, pre, kbd { ... }` (currently lines 163-168) with:

```css
code,
pre,
kbd {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}
```

Save. The `.skip-link` block (currently lines 170-188) stays but its `--inv-bg` / `--inv-text` references need updating. Replace the `background: var(--inv-bg);` line with `background: var(--text);` and the `color: var(--inv-text);` line with `color: var(--bg);`. Also change the `border-radius: var(--r-sm);` to `border-radius: var(--r-md);`.

- [ ] **Step 5: Update `App.jsx` to drop `NoiseOverlay` and `RepoIngestModal`, and pass theme props**

Open `frontend/src/App.jsx`. Make these edits:

a. Delete the `import Sidebar from './components/Sidebar';` — wait, keep it. Delete the `import RepoIngestModal from './components/RepoIngestModal';` line if present (it currently is NOT imported by `App.jsx`; verify by reading — `App.jsx` only imports `Sidebar`, `Header`, `ChatView`, `ReviewView`, `SkipLink`, `checkHealth`, and `gsap` setup. If the import is not there, skip this step.)

b. The `NoiseOverlay` is also not currently imported in `App.jsx` (verify by reading the current file). Skip if not imported.

c. In the JSX, inside the `<div ref={shellRef} className={...}>` block, keep `<SkipLink />`, the `nav-scrim` button, `<Sidebar>`, the `<div className="main-area">` with `<Header>` and the active view. The current code is already correct in that it does not render `NoiseOverlay` or `RepoIngestModal` — no change needed to the render tree.

d. Update the `<Header>` props. Find:

```jsx
        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          activeRepo={activeRepo}
          onMenu={() => setNavOpen(true)}
        />
```

Replace with:

```jsx
        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          activeRepo={activeRepo}
          onMenu={() => setNavOpen(true)}
          theme={theme}
          onSetTheme={setTheme}
        />
```

Save.

- [ ] **Step 6: Update `Header.jsx` to accept new props and remove the astryx TabList**

Replace the entire contents of `frontend/src/components/Header.jsx` with:

```jsx
import { Sun, Moon, List } from '@phosphor-icons/react';

export default function Header({ activeTab, setActiveTab, activeRepo, onMenu, theme, onSetTheme }) {
  const TABS = [
    { id: 'chat', label: 'Ask' },
    { id: 'review', label: 'Review' },
  ];

  return (
    <header className="topbar">
      <button type="button" className="menu-btn" onClick={onMenu} aria-label="Toggle navigation">
        <List size={15} weight="bold" />
      </button>

      <span className="wordmark">CodeCouncil</span>

      <span className="topbar-divider" aria-hidden="true" />

      <nav className="tab-switcher" aria-label="Workspace view">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`tab${activeTab === t.id ? ' is-active' : ''}`}
            onClick={() => setActiveTab(t.id)}
            aria-current={activeTab === t.id ? 'page' : undefined}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className="topbar-spacer" />

      <div className="topbar-meta" title={`Active repository: ${activeRepo || 'None'}`}>
        repo:&nbsp;<span className="repo-name">{activeRepo || 'none'}</span>
      </div>

      <div className="theme-toggle" role="group" aria-label="Color theme">
        <button
          type="button"
          className={`theme-opt${theme === 'light' ? ' is-active' : ''}`}
          onClick={() => onSetTheme('light')}
          aria-pressed={theme === 'light'}
          aria-label="Light theme"
        >
          <Sun size={12} weight="regular" />
        </button>
        <button
          type="button"
          className={`theme-opt${theme === 'dark' ? ' is-active' : ''}`}
          onClick={() => onSetTheme('dark')}
          aria-pressed={theme === 'dark'}
          aria-label="Dark theme"
        >
          <Moon size={12} weight="regular" />
        </button>
      </div>
    </header>
  );
}
```

Save. Note: this drops the `@astryxdesign/TabList` import and the `ChatCircleText` / `Scales` phosphor icons. The new markup uses text-only tab buttons. The class names (`tab`, `is-active`, `wordmark`, `topbar-divider`, `topbar-spacer`, `topbar-meta`, `repo-name`, `theme-toggle`, `theme-opt`) are styled in Task 2.

- [ ] **Step 7: Update `Sidebar.jsx` to drop the inline theme switch**

Open `frontend/src/components/Sidebar.jsx`. Find the function signature:

```jsx
export default function Sidebar({ repos, activeRepo, onSelectRepo, isHealthy, theme, onSetTheme }) {
```

Replace with:

```jsx
export default function Sidebar({ repos, activeRepo, onSelectRepo, isHealthy }) {
```

Also remove the `Sun, Moon,` import from the `@phosphor-icons/react` import (keep the others). Find:

```jsx
import {
  Plus,
  X,
  Sun,
  Moon,
  Folder,
  CheckCircle,
  WarningCircle,
} from '@phosphor-icons/react';
```

Replace with:

```jsx
import {
  Plus,
  X,
  Folder,
  CheckCircle,
  WarningCircle,
} from '@phosphor-icons/react';
```

In the JSX, find and delete the entire `<div className="theme-switch" ...>...</div>` block (the one with `Sun` / `Moon` buttons). Save. The rest of `Sidebar.jsx` is restyled in Task 2.

- [ ] **Step 8: Run lint to catch obvious breakage**

```bash
cd frontend
npm run lint
```

Expected: passes. If `oxlint` complains about unused imports, the most common culprit is `Sun` / `Moon` still being referenced in `Sidebar.jsx` (we removed them in Step 7). Fix inline by re-checking the import.

- [ ] **Step 9: Commit**

```bash
git add frontend/index.html frontend/src/index.css frontend/src/App.jsx frontend/src/components/Header.jsx frontend/src/components/Sidebar.jsx
git commit -m "frontend: switch to slate / slate-dark tokens and Fraunces+Inter+JetBrains Mono"
```

---

## Task 2: Shell, header, sidebar styling

**Files:**
- Modify: `frontend/src/index.css` (replace the `.app-shell`, `.sidebar*`, `.repo-item*`, `.add-repo*`, `.sidebar-footer*`, `.topbar`, `.menu-btn`, `.tab-switcher`, `.tab`, `.wordmark`, `.topbar-*`, `.theme-toggle*` blocks to match the demo)
- Modify: `frontend/src/components/Sidebar.jsx` (brand block, repo rows, ingest form markup — see "Sidebar markup" below)

**Interfaces:**
- Consumes: token system from Task 1
- Produces: visual shell that matches `frontend/_demo/shell.html` for the topbar + sidebar

- [ ] **Step 1: Replace the `.app-shell` and `.nav-scrim` rules**

In `frontend/src/index.css`, find the existing `.app-shell { ... }` block (currently lines 190-198) and replace it with:

```css
.app-shell {
  position: relative;
  display: grid;
  grid-template-columns: 260px 1fr;
  grid-template-rows: auto 1fr;
  width: 100vw;
  min-height: 100dvh;
  height: 100dvh;
  overflow: hidden;
  background: var(--bg);
}

.app-shell > .skip-link,
.app-shell > .nav-scrim,
.app-shell > .sidebar {
  grid-row: 1 / -1;
}

.app-shell > .main-area {
  grid-row: 2;
  grid-column: 2;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg);
}
```

Keep `.nav-scrim { display: none; }` (currently lines 200-202) — it's still needed for mobile.

- [ ] **Step 2: Replace the `.topbar` family rules**

In `frontend/src/index.css`, find and replace the entire `.topbar { ... }`, `.menu-btn { ... }`, `.tab-switcher { ... }`, `.topbar-meta { ... }` blocks (currently lines 470-514) with:

```css
/* ---------- Topbar ---------- */
.topbar {
  grid-column: 1 / -1;
  grid-row: 1;
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 16px 32px;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
}

.menu-btn {
  width: 28px;
  height: 28px;
  display: none;
  place-items: center;
  color: var(--text-muted);
  transition: color 120ms ease-out;
}

.menu-btn:hover {
  color: var(--text);
}

.wordmark {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: 20px;
  letter-spacing: -0.01em;
  color: var(--text);
}

.topbar-divider {
  width: 1px;
  height: 20px;
  background: var(--border);
}

.tab-switcher {
  display: flex;
  gap: 24px;
  flex: 1;
}

.tab {
  position: relative;
  padding: 6px 0;
  font-size: 13px;
  color: var(--text-muted);
  transition: color 200ms ease-out;
}

.tab::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 1px;
  opacity: 0.4;
  background-image: linear-gradient(to right, var(--text-muted) 33%, transparent 33%);
  background-size: 4px 1px;
  background-repeat: repeat-x;
}

.tab:hover {
  color: var(--text);
}

.tab.is-active {
  color: var(--text);
  font-weight: 500;
}

.tab.is-active::after {
  background: var(--clay);
  background-image: none;
  height: 2px;
  opacity: 1;
}

.topbar-spacer {
  flex: 1;
}

.topbar-meta {
  font-size: 11px;
  color: var(--text-muted);
  letter-spacing: 0.02em;
  display: flex;
  align-items: center;
  gap: 6px;
}

.topbar-meta .repo-name {
  font-family: var(--font-mono);
  color: var(--text);
  font-size: 11px;
}

.theme-toggle {
  display: flex;
  gap: 2px;
  font-size: 13px;
  color: var(--text-muted);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 2px;
}

.theme-opt {
  width: 26px;
  height: 22px;
  border-radius: 999px;
  color: inherit;
  display: grid;
  place-items: center;
  transition: background 120ms ease-out, color 120ms ease-out;
}

.theme-opt.is-active {
  background: var(--clay-soft);
  color: var(--clay);
}

.theme-opt:hover:not(.is-active) {
  color: var(--text);
}
```

Save. The existing `.topbar-meta` rule (currently has a 240px max-width, mono font, border, etc.) is fully replaced by the new minimal rule.

- [ ] **Step 3: Replace the `.sidebar` family rules**

In `frontend/src/index.css`, find and replace the `.sidebar { ... }`, `.sidebar-brand { ... }`, `.sidebar-mark { ... }`, `.sidebar-logo-text { ... }`, `.sidebar-logo-sub { ... }`, `.sidebar-repos { ... }`, `.sidebar-section-label { ... }`, `.repo-item { ... }`, `.repo-item-name { ... }`, `.repo-icon { ... }`, `.add-repo-btn { ... }`, `.add-repo-form { ... }`, `.add-repo-form-inner { ... }`, `.add-repo-tabs { ... }`, `.add-repo-tab { ... }`, `.form-actions { ... }`, `.sidebar-footer { ... }`, `.status-pill { ... }`, `.status-dot { ... }` blocks (currently lines 205-456, everything from `.sidebar` through `.theme-opt:hover:not(.active)`) with:

```css
/* ---------- Sidebar ---------- */
.sidebar {
  position: relative;
  grid-column: 1;
  grid-row: 2;
  z-index: 2;
  border-right: 1px solid var(--border);
  padding: 28px 24px;
  display: flex;
  flex-direction: column;
  gap: 28px;
  min-height: 0;
  background: var(--bg);
  overflow-y: auto;
}

.sidebar-brand-name {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: 22px;
  letter-spacing: -0.01em;
  line-height: 1.1;
  color: var(--text);
}

.sidebar-brand-sub {
  margin-top: 6px;
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.sidebar-brand-divider {
  margin-top: 24px;
  height: 1px;
  background: var(--border);
}

.sidebar-section-label {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 12px;
}

.repo-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px 8px 12px;
  border-radius: 2px;
  font-size: 13px;
  color: var(--text);
  position: relative;
  transition: background 120ms ease-out;
  text-align: left;
  width: 100%;
}

.repo-item:hover {
  background: var(--hover);
}

.repo-item-name {
  flex: 1;
  font-family: var(--font-mono);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.repo-icon {
  width: 14px;
  height: 14px;
  color: var(--text-muted);
  flex-shrink: 0;
}

.repo-item.is-active {
  font-weight: 600;
}

.repo-item.is-active::before {
  content: "";
  position: absolute;
  left: 0;
  top: 6px;
  bottom: 6px;
  width: 2px;
  background: var(--clay);
}

.repo-item.is-active .repo-icon {
  color: var(--clay);
}

.add-repo-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  padding: 6px 0;
  font-size: 12px;
  color: var(--text-muted);
  letter-spacing: 0.02em;
  transition: color 120ms ease-out;
}

.add-repo-btn:hover {
  color: var(--text);
}

.add-repo-form {
  margin-top: 12px;
  padding: 16px 0 0;
  border-top: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.add-repo-form-close {
  align-self: flex-end;
  font-size: 10px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.add-repo-form-close:hover {
  color: var(--text);
}

.add-repo-tabs {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--text-muted);
}

.add-repo-tab {
  letter-spacing: 0.02em;
  padding-bottom: 2px;
  border-bottom: 1px solid transparent;
}

.add-repo-tab.is-active {
  color: var(--text);
  border-bottom-color: var(--clay);
}

.add-repo-form .field label {
  display: block;
  font-size: 10px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 4px;
}

.add-repo-form input {
  width: 100%;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text);
}

.add-repo-submit {
  width: 100%;
  background: var(--clay);
  color: #fff;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.04em;
  padding: 9px 12px;
  border-radius: 999px;
  transition: filter 120ms ease-out;
}

.add-repo-submit:hover:not(:disabled) {
  filter: brightness(1.05);
}

.add-repo-submit:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.add-repo-feedback {
  font-size: 12px;
}

.add-repo-feedback.ok {
  color: var(--sage);
}

.add-repo-feedback.err {
  color: var(--error);
}

.sidebar-footer {
  margin-top: auto;
  padding-top: 16px;
  border-top: 1px solid var(--border);
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--text-muted);
}

.status-pill {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  font-family: var(--font-mono);
  color: var(--text-muted);
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--text-muted);
  flex-shrink: 0;
}

.status-dot.is-on {
  background: var(--sage);
}

.status-dot.is-down {
  background: var(--error);
}
```

Save. The old `.sidebar-mark`, `.sidebar-logo-text`, `.sidebar-logo-sub`, `.add-repo-form-inner`, `.form-actions`, and `.theme-switch` rules are gone.

- [ ] **Step 4: Update `Sidebar.jsx` markup to match the new class names**

Open `frontend/src/components/Sidebar.jsx`. Replace the entire JSX return block (everything from `return (` to the matching `);`) with the following. Keep the function body (state, handlers) above the `return` exactly as-is — only the JSX and one className swap on the form's submit button change.

```jsx
  return (
    <aside className="sidebar">
      <div>
        <div className="sidebar-brand-name">CodeCouncil</div>
        <div className="sidebar-brand-sub">AI Codebase Intelligence</div>
        <div className="sidebar-brand-divider" />
      </div>

      <div>
        <div className="sidebar-section-label">Repositories</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {repos.map((r) => (
            <button
              key={r}
              type="button"
              className={`repo-item${r === activeRepo ? ' is-active' : ''}`}
              onClick={() => onSelectRepo(r)}
              aria-current={r === activeRepo ? 'true' : undefined}
            >
              <Folder className="repo-icon" size={14} weight={r === activeRepo ? 'fill' : 'regular'} />
              <span className="repo-item-name">{r}</span>
            </button>
          ))}
        </div>

        {!adding && (
          <button type="button" className="add-repo-btn" onClick={() => setAdding(true)}>
            <Plus size={13} weight="bold" />
            Index Repository
          </button>
        )}

        {adding && (
          <form className="add-repo-form" onSubmit={handleIngest}>
            <button type="button" className="add-repo-form-close" onClick={closeForm}>
              Close ×
            </button>

            <div className="add-repo-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={sourceType === 'github'}
                className={`add-repo-tab${sourceType === 'github' ? ' is-active' : ''}`}
                onClick={() => setSourceType('github')}
              >
                github
              </button>
              <span style={{ color: 'var(--border-strong)' }}>·</span>
              <button
                type="button"
                role="tab"
                aria-selected={sourceType === 'local'}
                className={`add-repo-tab${sourceType === 'local' ? ' is-active' : ''}`}
                onClick={() => setSourceType('local')}
              >
                local
              </button>
            </div>

            <div className="field">
              <label htmlFor="repo-path">
                {sourceType === 'github' ? 'Repository URL' : 'Folder path'}
              </label>
              <input
                id="repo-path"
                type="text"
                value={inputPath}
                onChange={(e) => setInputPath(e.target.value)}
                placeholder={sourceType === 'github'
                  ? 'https://github.com/owner/repo'
                  : 'D:/projects/my-repo'}
                disabled={loading}
                autoFocus
              />
            </div>

            <div className="field">
              <label htmlFor="repo-id">
                Identifier <span style={{ textTransform: 'none', letterSpacing: 0 }}>(optional)</span>
              </label>
              <input
                id="repo-id"
                type="text"
                value={repoId}
                onChange={(e) => setRepoId(e.target.value)}
                placeholder="auto-derived from path"
                disabled={loading}
              />
            </div>

            {feedback && (
              <div className={`add-repo-feedback ${feedback.type}`} role="status">
                {feedback.type === 'ok'
                  ? <CheckCircle size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                  : <WarningCircle size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />}
                {feedback.msg}
              </div>
            )}

            <button type="submit" className="add-repo-submit" disabled={loading || !inputPath.trim()}>
              {loading ? (sourceType === 'github' ? 'Indexing…' : 'Indexing…') : 'Index Repository'}
            </button>
          </form>
        )}
      </div>

      <div className="sidebar-footer">
        <span
          className={`status-dot ${isHealthy ? 'is-on' : 'is-down'}`}
          aria-hidden="true"
        />
        <span>{isHealthy ? 'operational' : 'offline'}</span>
      </div>
    </aside>
  );
```

Save. The function's `handleIngest` and `closeForm` and the `feedback.type` values (`'ok' | 'err'`) are unchanged — they map cleanly to `add-repo-feedback.ok` and `.err`.

- [ ] **Step 5: Drop the now-unused `.btn-primary` / `.btn-ghost` rules from old sidebar form styles**

The old `.btn-ghost`, `.btn-icon-only`, `.btn-fill`, `.magnetic-submit` rules (currently lines 539-568 of `index.css`) are still referenced by `ChatView.jsx` and `ReviewView.jsx`. Do NOT delete them — they will be restyled in Tasks 3 and 4. The `.theme-switch` and `.theme-opt` rules (lines 426-456) are no longer used because we removed the inline theme switch from `Sidebar.jsx`; delete them.

In `frontend/src/index.css`, find the entire `.theme-switch { ... }` block including `.theme-opt { ... }` and `.theme-opt.active { ... }` and `.theme-opt:hover:not(.active) { ... }` (currently lines 426-456). Delete that block. Save.

- [ ] **Step 6: Run lint**

```bash
cd frontend
npm run lint
```

Expected: passes. If `oxlint` reports unused `Folder`, `CheckCircle`, `WarningCircle`, `Plus`, or `X` imports in `Sidebar.jsx`, that means a markup section was skipped in Step 4 — re-open and verify the JSX is complete.

- [ ] **Step 7: Smoke-test the dev server**

```bash
cd frontend
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). Verify visually:
- The topbar shows "CodeCouncil · Ask · Review · repo: code-council · ☀/☾" in editorial type (Fraunces wordmark, Inter body, JetBrains Mono for `code-council`)
- The active tab "Ask" has a 2px solid clay underline; "Review" has a 1px dotted grey underline
- The sidebar brand block reads "CodeCouncil" (Fraunces) and "AI CODEBASE INTELLIGENCE" (Inter uppercase)
- Each repo row is a flat row, hover tint is subtle, active repo has a 2px left rule in clay and bold weight
- The "Index Repository" button is a ghost text with a `+` glyph
- Clicking the theme toggle swaps the entire palette between slate-dark and slate
- The dev server returns no console errors

Press `Ctrl+C` to stop the server.

- [ ] **Step 8: Commit**

```bash
git add frontend/src/index.css frontend/src/components/Sidebar.jsx
git commit -m "frontend: restyle header and sidebar to match demo (editorial shell)"
```

---

## Task 3: Chat view styling

**Files:**
- Modify: `frontend/src/index.css` (replace `.main-area`, `.view-pane`, `.chat-area`, `.empty-state`, `.msg-*`, `.citations-*`, `.input-bar*`, `.chat-input`, `.input-hint`, `.msg-skeleton`, `.skel-line` rules to match the demo)
- Modify: `frontend/src/components/ChatView.jsx` (empty state adds the Fraunces title + 3 chip suggestions)

**Interfaces:**
- Consumes: token system + shell from Tasks 1-2
- Produces: visual chat view that matches `frontend/_demo/shell.html` empty state + message bubbles + input bar

- [ ] **Step 1: Replace the `.main-area`, `.view-pane`, `.chat-area`, `.empty-state` rules**

In `frontend/src/index.css`, find the `.main-area { ... }` (currently lines 459-468), `.view-pane { ... }` (lines 583-588), `.chat-area { ... }` (lines 590-600), `.empty-state { ... }` (lines 602-621), `.empty-title { ... }` (lines 608-614), `.empty-sub { ... }` (lines 616-621) blocks. Delete the `.main-area` block (no longer needed; covered by `.app-shell > .main-area` in Task 1). Replace `.view-pane`, `.chat-area`, `.empty-state`, `.empty-title`, `.empty-sub` with:

```css
.view-pane {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  gap: 24px;
  padding: 40px 48px 0;
}

.chat-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 28px;
  overflow-y: auto;
  padding: 8px 4px 24px;
  max-width: 720px;
  width: 100%;
  margin: 0 auto;
}

.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  max-width: 640px;
  padding: 48px 0;
}

.empty-title {
  font-family: var(--font-display);
  font-weight: 500;
  font-size: 40px;
  letter-spacing: -0.015em;
  color: var(--text);
  margin: 0 0 14px;
}

.empty-sub {
  font-size: 15px;
  color: var(--text-muted);
  line-height: 1.6;
  max-width: 540px;
  margin: 0;
}

.suggest-chips {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 24px;
}

.chip {
  font-size: 12px;
  padding: 6px 12px;
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  color: var(--text-muted);
  background: transparent;
  transition: color 120ms ease-out, border-color 120ms ease-out;
}

.chip:hover {
  color: var(--text);
  border-color: var(--text-muted);
}
```

Save.

- [ ] **Step 2: Replace the message-bubble, citation, skeleton rules**

In `frontend/src/index.css`, find `.msg-row { ... }` (lines 623-635), `.msg-label { ... }` (lines 637-642), `.msg-bubble { ... }` (lines 644-670), `.citations-block { ... }` (lines 672-687), `.citation-list { ... }` (lines 689-693), `.citation-pill { ... }` (lines 695-706), `.msg-skeleton { ... }` (lines 708-717), `.skel-line { ... }` (lines 719-742) and replace with:

```css
.msg-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.msg-row.user {
  align-items: flex-start;
}

.msg-row.assistant {
  align-items: flex-start;
}

.msg-label {
  font-size: 10px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-muted);
  font-family: var(--font-ui);
}

.msg-bubble {
  max-width: 720px;
  padding: 14px 18px;
  border-radius: 4px;
  font-size: 14px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
  background: var(--surface);
  border: 1px solid var(--border);
}

.msg-bubble.user {
  background: var(--surface);
  border: 1px solid var(--border);
}

.msg-bubble.assistant {
  background: transparent;
  border: 1px solid var(--border);
  border-left: 2px solid var(--clay);
}

.msg-bubble.assistant.error {
  border-left-color: var(--error);
  color: var(--error);
}

.citations-block {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.citations-label {
  font-size: 10px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 4px;
}

.citation-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.citation-pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-mono);
  font-size: 11px;
  padding: 4px 0;
  background: transparent;
  border: 0;
  color: var(--text);
}

.citation-pill .citation-file {
  color: var(--text);
}

.citation-pill .citation-lines {
  color: var(--text-muted);
}

.msg-skeleton {
  max-width: 380px;
  padding: 14px 18px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 4px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.skel-line {
  height: 8px;
  border-radius: 3px;
  background: var(--hover);
  position: relative;
  overflow: hidden;
}

.skel-line.short {
  width: 55%;
}

.skel-line::after {
  content: "";
  position: absolute;
  inset: 0;
  transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, var(--clay-soft), transparent);
  animation: shimmer 1.4s var(--ease) infinite;
}

@keyframes shimmer {
  to {
    transform: translateX(100%);
  }
}
```

Save.

- [ ] **Step 3: Replace the `.input-bar` family rules**

In `frontend/src/index.css`, find the `.input-bar-wrap { ... }` (lines 745-747), `.input-bar { ... }` (lines 749-760), `.input-bar-inner { ... }` (lines 762-768), `textarea.chat-input { ... }` (lines 770-781), `textarea.chat-input:focus-visible { ... }` (lines 783-786), `.input-hint { ... }` (lines 788-791), `.input-hint kbd { ... }` (lines 793-800), `.input-bar .btn-primary { ... }` (lines 802-804) and replace with:

```css
.input-bar-wrap {
  border-top: 1px solid var(--border);
  padding-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: 720px;
  width: 100%;
  margin: 0 auto;
}

.input-bar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: transparent;
  border: 0;
  border-radius: 0;
  padding: 0;
  width: 100%;
  max-width: none;
  align-items: stretch;
}

.input-bar-inner {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0;
}

textarea.chat-input {
  width: 100%;
  resize: none;
  padding: 10px 0;
  font-family: var(--font-ui);
  font-size: 14px;
  border: 0;
  border-bottom: 1px solid var(--border-strong);
  background: transparent;
  min-height: 36px;
  max-height: 120px;
  line-height: 1.5;
  caret-color: var(--clay);
}

textarea.chat-input:focus-visible {
  border-bottom-color: var(--clay);
  outline: none;
  box-shadow: none;
}

.input-hint {
  font-size: 11px;
  color: var(--text-muted);
}

.input-hint kbd {
  display: inline-block;
  padding: 1px 5px;
  border: 1px solid var(--border);
  border-radius: 3px;
  background: var(--surface);
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-muted);
}

.input-bar-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11px;
  color: var(--text-muted);
}

.send-btn {
  background: var(--clay);
  color: #fff;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 7px 14px;
  border-radius: 999px;
  transition: filter 120ms ease-out;
}

.send-btn:hover:not(:disabled) {
  filter: brightness(1.05);
}

.send-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
```

Save.

- [ ] **Step 4: Add chip-suggestion state + JSX to `ChatView.jsx`**

Open `frontend/src/components/ChatView.jsx`. Add a `SUGGESTIONS` constant near the top of the component (after the existing `useState` calls, before the `useGSAP` call):

```jsx
const SUGGESTIONS = [
  'How does ingestion work?',
  'What does the divide function do?',
  'Where is the Gemini call made?',
];
```

Find the empty-state `<div className="empty-state">` block (currently around lines 69-78). Replace the entire `messages.length === 0 ? (...) : (...)` expression with:

```jsx
        {messages.length === 0 ? (
          <div className="empty-state">
            <h1 className="empty-title">
              {activeRepo ? `Ask ${activeRepo}` : 'No Repository Selected'}
            </h1>
            <p className="empty-sub">
              {activeRepo
                ? 'Ask natural language questions about architecture, functions, or data flows. Answers include exact file and line citations.'
                : 'Select or index a repository in the sidebar to start asking questions.'}
            </p>
            {activeRepo && (
              <div className="suggest-chips">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="chip"
                    onClick={() => send(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
```

Then close the `})` of the ternary after the `messages.map(...)` block — no change there.

Also find the input bar block and update the bottom hint + send button to use the new class names. The current `input-bar` has the form, the `input-bar-inner` div, the textarea, the `input-hint` paragraph, and a `Send` button. The new layout puts the hint and the send button on the same row in a `input-bar-footer` div. Replace the section that currently looks like:

```jsx
            <p className="input-hint">
              <kbd>Enter</kbd> to submit, <kbd>Shift</kbd>+<kbd>Enter</kbd> for newline
            </p>
          </div>
          <button
            type="submit"
            className="btn-primary"
            ...
          >
```

with:

```jsx
          </div>
          <div className="input-bar-footer">
            <span className="input-hint">
              Press <kbd>Enter</kbd> to send · <kbd>Shift</kbd>+<kbd>Enter</kbd> for newline
            </span>
            <button
              type="submit"
              className="send-btn"
              disabled={loading || !input.trim() || !activeRepo}
            >
              <PaperPlaneRight size={12} weight="bold" style={{ marginRight: 4, verticalAlign: '-1px' }} />
              Send
            </button>
          </div>
```

Save. The `input-bar-wrap` opening `<div className="input-bar-wrap">` and the inner `<form className="input-bar">` stay.

- [ ] **Step 5: Run lint**

```bash
cd frontend
npm run lint
```

Expected: passes.

- [ ] **Step 6: Smoke-test the chat view**

```bash
cd frontend
npm run dev
```

In the browser, on the Ask tab with the default repo `code-council`:
- Empty state: large Fraunces "Ask code-council" title, 15px muted subtitle, three pill chips ("How does ingestion work?", "What does the divide function do?", "Where is the Gemini call made?")
- Type a question and press Enter. The user bubble is a surface panel with a hairline border. The assistant bubble (if a real backend is running) has a 2px clay left rule
- The "Send" button is a clay pill in the bottom-right
- The hint "Press Enter to send · Shift+Enter for newline" sits bottom-left in 11px muted

Press `Ctrl+C` to stop the server.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/index.css frontend/src/components/ChatView.jsx
git commit -m "frontend: restyle chat view to match demo (Fraunces title, editorial bubbles)"
```

---

## Task 4: Review view + timeline styling

**Files:**
- Modify: `frontend/src/index.css` (replace `.review-area`, `.review-sub`, `.review-form*`, `.review-empty`, `.role-*`, `.verdict-*`, `.agents-bento`, `.skeleton-bento`, `.inline-msg`, `.tl-*` rules to match the demo)
- Modify: `frontend/src/components/ReviewView.jsx` (verdict banner class swaps; no markup overhaul required)
- Modify: `frontend/src/components/ReviewTimeline.jsx` (verdict color classes; no markup overhaul required)

**Interfaces:**
- Consumes: token system + shell from Tasks 1-3
- Produces: visual review view + timeline that matches `frontend/_demo/shell.html`

- [ ] **Step 1: Replace the `.review-area` and `.review-form` rules**

In `frontend/src/index.css`, find `.review-area { ... }` (lines 807-814), `.review-sub { ... }` (lines 816-826), `.review-form { ... }` (lines 828-834), `.review-form-inner { ... }` (lines 836-840), `.review-form textarea { ... }` (lines 842-848), `.review-form-footer { ... }` (lines 850-855), `.review-meta { ... }` (lines 857-861) and replace with:

```css
.review-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 28px;
  overflow-y: auto;
  padding: 40px 48px 36px;
  max-width: 52rem;
  width: 100%;
  margin: 0 auto;
}

.review-sub {
  font-size: 13px;
  color: var(--text-muted);
  line-height: 1.6;
  max-width: 720px;
  margin: 0;
}

.review-sub strong {
  color: var(--text);
  font-weight: 500;
  font-family: var(--font-mono);
}

.review-form {
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 20px;
  background: var(--surface);
}

.review-form-inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.review-form textarea {
  width: 100%;
  border: 0;
  border-bottom: 1px solid var(--border-strong);
  background: transparent;
  padding: 6px 0;
  font-family: var(--font-ui);
  font-size: 13px;
  line-height: 1.55;
  color: var(--text);
  outline: none;
  min-height: 110px;
  resize: none;
  caret-color: var(--clay);
  border-radius: 0;
}

.review-form textarea:focus-visible {
  border-bottom-color: var(--clay);
  box-shadow: none;
  outline: none;
}

.review-form .field label {
  color: var(--text);
  font-size: 11px;
  letter-spacing: 0.04em;
  text-transform: none;
  display: block;
  margin-bottom: 4px;
}

.review-form-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.review-meta {
  font-size: 11px;
  color: var(--text-muted);
  font-family: var(--font-mono);
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--clay);
  color: #fff;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.04em;
  padding: 8px 16px;
  border-radius: 999px;
  transition: filter 120ms ease-out;
  border: 0;
}

.btn-primary:hover:not(:disabled) {
  filter: brightness(1.05);
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
```

Save. The `.btn-primary` block is the canonical review-form submit button. ChatView's "Send" button uses the new `.send-btn` class (defined in Task 3 Step 3), so this `.btn-primary` is only consumed by `ReviewView.jsx` now.

- [ ] **Step 2: Replace the `.review-empty` and `.role-*` rules**

Find `.review-empty { ... }` (lines 863-870), `.role-row { ... }` (lines 872-883), `.role-icon { ... }` (lines 885-893), `.role-name { ... }` (lines 895-899), `.role-copy { ... }` (lines 901-906) and replace with:

```css
.review-empty {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface);
  overflow: hidden;
}

.role-row {
  display: grid;
  grid-template-columns: 32px 1fr;
  gap: 14px;
  align-items: start;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
}

.role-row:last-child {
  border-bottom: 0;
}

.role-icon {
  width: 28px;
  height: 28px;
  border-radius: 4px;
  display: grid;
  place-items: center;
  background: var(--bg);
  color: var(--text-muted);
  border: 1px solid var(--border);
}

.role-name {
  font-size: 11px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-muted);
  font-weight: 600;
}

.role-name strong {
  color: var(--text);
}

.role-copy {
  font-size: 13px;
  color: var(--text);
  line-height: 1.55;
  margin: 4px 0 0;
}
```

Save.

- [ ] **Step 3: Replace the verdict banner and timeline rules**

Find the `.verdict-banner` (lines 909-915), `.verdict-tag` (lines 917-924), `.verdict-title` (lines 926-938), `.verdict-summary` (lines 940-945), `.agents-bento` (lines 948-952), `.agent-status` (lines 954-981), `.tl-board` (lines 984-989), `.tl-lane` (lines 991-993), `.tl-agent` (lines 995-1001), `.tl-agent-icon` (lines 1003-1012), `.tl-agent-name` (lines 1014-1019), `.tl-cell` (lines 1021-1037), the `@media (min-width: 768px) { .tl-r1::after ... }` (lines 1039-1062), `.tl-cell-top` (lines 1064-1070), `.tl-round-label` (lines 1072-1078), `.tl-cell-badges` (lines 1080-1084), `.tl-risk` (lines 1086-1110), `.tl-opinion` (lines 1112-1125), `.tl-toggle` (lines 1127-1141), `.tl-caret` (lines 1143-1148), `.tl-revised` (lines 1151-1165), `.tl-verdict` (lines 1167-1204), the `@media (max-width: 767px) { .tl-board ... }` (lines 1206-1251), `.skeleton-bento .skel-card` (lines 1253-1262), `.inline-msg` (lines 1264-1284) blocks. Replace with:

```css
.verdict-banner {
  border: 1px solid var(--border);
  border-left: 3px solid var(--clay);
  border-radius: 4px;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: var(--surface);
}

.verdict-banner.is-approve {
  border-left-color: var(--sage);
}

.verdict-banner.is-warn {
  border-left-color: var(--gold);
}

.verdict-banner.is-reject {
  border-left-color: var(--error);
}

.verdict-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}

.verdict-tag {
  font-size: 10px;
  font-family: var(--font-mono);
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.18em;
  margin-bottom: 2px;
}

.verdict-title {
  font-family: var(--font-display);
  font-weight: 500;
  font-size: 24px;
  letter-spacing: -0.01em;
  color: var(--text);
}

.verdict-title.approved {
  color: var(--sage);
}

.verdict-title.needs-changes {
  color: var(--gold);
}

.verdict-summary {
  font-size: 13px;
  color: var(--text);
  line-height: 1.6;
  max-width: 720px;
  margin: 0;
}

.verdict-pills {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.pill {
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--hover);
  color: var(--text-muted);
}

.agents-bento {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.skeleton-bento {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.skeleton-bento .skel-card {
  min-height: 100px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.agent-status {
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--text-muted);
  font-family: var(--font-ui);
  padding: 0;
  background: transparent;
  border: 0;
}

.agent-status.is-ok {
  color: var(--sage);
}

.agent-status.is-warn {
  color: var(--gold);
}

.agent-status.is-err {
  color: var(--error);
}

.inline-msg {
  font-size: 12px;
  padding: 8px 10px;
  border-radius: 4px;
  border: 1px solid var(--border);
  color: var(--text-2);
  background: var(--surface);
}

.inline-msg.err {
  background: var(--error-soft);
  border-color: var(--error);
  color: var(--error);
}

.inline-msg.ok {
  background: var(--sage-soft);
  border-color: var(--sage);
  color: var(--sage);
}

/* ---------- Review Timeline ---------- */
.tl-board {
  display: grid;
  grid-template-columns: 132px minmax(0, 1fr) minmax(0, 1fr) 168px;
  gap: 20px 28px;
  align-items: stretch;
}

.tl-lane {
  display: contents;
}

.tl-agent {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
  padding-right: 4px;
}

.tl-agent-icon {
  width: 26px;
  height: 26px;
  border-radius: 4px;
  background: var(--bg);
  border: 1px solid var(--border);
  display: grid;
  place-items: center;
  color: var(--text-muted);
}

.tl-agent-name {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-muted);
  line-height: 1.3;
}

.tl-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 88px;
  padding: 12px 14px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 4px;
  transition: border-color 120ms ease-out;
}

.tl-cell.is-revised {
  border-color: var(--gold);
  box-shadow: inset 3px 0 0 var(--gold);
}

@media (min-width: 768px) {
  .tl-r1::after,
  .tl-r2::after {
    content: "";
    position: absolute;
    top: 50%;
    right: -28px;
    width: 28px;
    border-top: 1px dashed var(--border-strong);
  }
  .tl-r1::before,
  .tl-r2::before {
    content: "";
    position: absolute;
    top: 50%;
    right: -30px;
    margin-top: -3px;
    border-left: 4px solid var(--border-strong);
    border-top: 3px solid transparent;
    border-bottom: 3px solid transparent;
  }
}

.tl-cell-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.tl-round-label {
  font-size: 10px;
  font-family: var(--font-mono);
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.tl-cell-badges {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tl-risk {
  display: inline-flex;
  align-items: center;
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid currentColor;
  font-family: var(--font-ui);
  font-weight: 500;
  background: transparent;
}

.tl-risk-low {
  color: var(--sage);
}

.tl-risk-medium {
  color: var(--gold);
}

.tl-risk-high {
  color: var(--error);
}

.tl-opinion {
  font-size: 13px;
  color: var(--text);
  line-height: 1.55;
  margin: 0;
  overflow-wrap: break-word;
}

.tl-opinion.clamped {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  overflow: hidden;
}

.tl-toggle {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  font-weight: 500;
  color: var(--text-muted);
  padding: 2px 0;
  transition: color 120ms ease-out;
  background: transparent;
  border: 0;
}

.tl-toggle:hover {
  color: var(--text);
}

.tl-caret {
  transition: transform 120ms ease-out;
}

.tl-caret.up {
  transform: rotate(180deg);
}

.tl-revised {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--gold);
  font-family: var(--font-ui);
  font-weight: 500;
}

.tl-verdict {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  text-align: center;
  padding: 16px 12px;
  border: 1px solid var(--border-strong);
  border-radius: 4px;
  background: var(--surface);
}

.tl-verdict-tag {
  font-size: 10px;
  font-family: var(--font-mono);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  opacity: 0.75;
}

.tl-verdict-value {
  font-family: var(--font-display);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.tl-board.approved .tl-verdict {
  border-color: var(--sage);
  background: var(--sage-soft);
  color: var(--sage);
}

.tl-board.needs-changes .tl-verdict {
  border-color: var(--gold);
  background: var(--gold-soft);
  color: var(--gold);
}

@media (max-width: 767px) {
  .tl-board {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .tl-lane {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 4px;
  }
  .tl-agent {
    flex-direction: row;
    align-items: center;
  }
  .tl-r1::after,
  .tl-r2::after {
    content: "";
    position: absolute;
    top: auto;
    bottom: -11px;
    left: 26px;
    right: auto;
    width: 0;
    height: 10px;
    border-top: 0;
    border-left: 1px dashed var(--border-strong);
  }
  .tl-r1::before,
  .tl-r2::before {
    display: none;
  }
  .tl-verdict {
    grid-row: auto !important;
  }
}
```

Save. The old `agent-status.approved|flagged|concerned` modifier classes are gone; the new `is-ok|is-warn|is-err` modifier classes are added (these match what the demo's review-timeline uses).

- [ ] **Step 4: Update `ReviewView.jsx` to use the new banner class**

Open `frontend/src/components/ReviewView.jsx`. Find the verdict banner block:

```jsx
          <div className="verdict-banner">
            <div className="verdict-tag">Council Verdict</div>
            <div className={`verdict-title ${result.verdict === 'APPROVED' ? 'approved' : 'needs-changes'}`}>
              {result.verdict}
            </div>
            {result.summary && <p className="verdict-summary">{result.summary}</p>}
          </div>
```

Replace with:

```jsx
          <div
            className={`verdict-banner ${
              result.verdict === 'APPROVED'
                ? 'is-approve'
                : result.verdict === 'REJECTED'
                ? 'is-reject'
                : 'is-warn'
            }`}
          >
            <div className="verdict-row">
              <span className="verdict-tag">Council Verdict</span>
            </div>
            <div className={`verdict-title ${result.verdict === 'APPROVED' ? 'approved' : 'needs-changes'}`}>
              {result.verdict}
            </div>
            {result.summary && <p className="verdict-summary">{result.summary}</p>}
          </div>
```

Save.

- [ ] **Step 5: Update `ReviewTimeline.jsx` agent-status class mapping**

Open `frontend/src/components/ReviewTimeline.jsx`. Read the file to find how `statusClass` is imported (`../lib/reviewHelpers`). Open `frontend/src/lib/reviewHelpers.js` (if it exists) and read the `statusClass` function. If it returns classes like `approved`, `flagged`, `concerned`, update it to return the new `is-ok`, `is-warn`, `is-err` classes. The file likely looks like:

```js
export function statusClass(s) {
  if (!s) return '';
  const v = s.toLowerCase();
  if (v === 'ok' || v === 'approved' || v === 'pass') return 'approved';
  if (v === 'warn' || v === 'concerned' || v === 'flag') return 'concerned';
  if (v === 'err' || v === 'error' || v === 'fail' || v === 'reject') return 'flagged';
  return '';
}
```

Replace the function with:

```js
export function statusClass(s) {
  if (!s) return '';
  const v = s.toLowerCase();
  if (v === 'ok' || v === 'approved' || v === 'pass') return 'is-ok';
  if (v === 'warn' || v === 'concerned' || v === 'flag') return 'is-warn';
  if (v === 'err' || v === 'error' || v === 'fail' || v === 'reject') return 'is-err';
  return '';
}
```

Save. If the file is structured differently, locate the equivalent function and apply the same mapping. The key change is the returned class names: `approved` → `is-ok`, `concerned` → `is-warn`, `flagged` → `is-err`.

- [ ] **Step 6: Run lint**

```bash
cd frontend
npm run lint
```

Expected: passes.

- [ ] **Step 7: Smoke-test the review view**

```bash
cd frontend
npm run dev
```

In the browser, on the Review tab:
- The form is a flat surface panel with a hairline border, the textarea has only a bottom border, the "▶ Run Review" button is a clay pill
- The empty state below the form shows three role rows (Security / Performance / Architecture) each with an icon, an uppercase label, and a 13px description
- If a real backend is running, click "Run Review" — the verdict banner appears with a 3px left rule in clay (or sage if APPROVED, gold if needs-changes, muted red if REJECTED), the "Council Verdict" mono tag, the large Fraunces 24px verdict title, and a summary
- The agent timeline grid renders as `agent | round 1 | round 2 | final verdict`. The final verdict panel on the right has a sage border when approved, gold when needs-changes
- Long opinions clamp to 3 lines with a "Show more" toggle; revised opinions show a gold left inset rule and a small "↺ revised" pill in gold

Press `Ctrl+C` to stop the server.

- [ ] **Step 8: Commit**

```bash
git add frontend/src/index.css frontend/src/components/ReviewView.jsx frontend/src/components/ReviewTimeline.jsx frontend/src/lib/reviewHelpers.js
git commit -m "frontend: restyle review view and timeline to match demo"
```

---

## Task 5: Build, lint, manual verification, spec append, commit, PR

**Files:**
- Modify: `docs/superpowers/specs/2026-08-29-shell-polish-design.md` (append "Status: shipped 2026-09-01" section)
- No new code

- [ ] **Step 1: Run a production build**

```bash
cd frontend
npm run build
```

Expected: build succeeds. Bundle should be smaller than before because `RepoIngestModal`'s deps (`@astryxdesign/Dialog`, `SegmentedControl`, `TextInput`, `Button`) and the `RepoIngestModal` and `NoiseOverlay` modules are no longer pulled into the entry chunk.

If the build fails because some component still references a class that was deleted from `index.css`, the most common culprit is a leftover `.btn-ghost` / `.btn-icon-only` / `.btn-fill` / `.magnetic-submit` reference. Re-grep `frontend/src/components/*.jsx` for those class names and either remove the className or add a stub rule to `index.css`. The expected outcome is a clean build.

- [ ] **Step 2: Run lint one more time**

```bash
cd frontend
npm run lint
```

Expected: passes.

- [ ] **Step 3: Manual verification — full demo walkthrough**

```bash
cd frontend
npm run dev
```

Walk through every flow in the demo and confirm the prod app matches:

1. **Topbar (default load, dark theme):** wordmark "CodeCouncil" in Fraunces semibold 20px; tab "Ask" with 2px clay underline, tab "Review" with 1px dotted grey underline; right cluster shows "repo: code-council" and `☀/☾` pill
2. **Sidebar:** brand block "CodeCouncil" (Fraunces 22px) + "AI CODEBASE INTELLIGENCE" subtitle; "REPOSITORIES" label; one repo row "code-council" with active state (2px clay left rule, bold weight, filled folder icon); "Index Repository" ghost button at the bottom
3. **Chat empty state (Ask tab):** centered Fraunces 40px "Ask code-council" title, 15px muted subtitle, three pill chips
4. **Theme toggle:** click `☀` — entire app swaps to light (slate) palette; click `☾` — swaps back to dark (slate-dark)
5. **Ingest form:** click "Index Repository" — the form expands inline; the source-type tabs `github · local` are text links with the active one underlined in clay; the inputs are flat with bottom-border-only; the "Index Repository" submit is a full-width clay pill; the "Close ×" link is in 10px uppercase tracked-out
6. **Review empty state (Review tab):** "Submit a proposed code change..." subhead with the active repo in mono bold; the form panel; the three role rows in the empty state below
7. **Run review (if backend is up):** verdict banner appears with the correct left-rule color for the verdict; the timeline grid renders `agent | round 1 | round 2 | final verdict`; the final verdict panel has the right border color
8. **Mobile (<=720px):** resize the browser narrow — the sidebar slides over (existing `app-shell.nav-open` behavior), the menu button appears in the topbar, the topbar-meta hides, the timeline stacks vertically with per-lane cards
9. **Accessibility smoke check:** tab through the page; every focusable element has a visible 2px clay focus ring

Press `Ctrl+C` to stop the server.

- [ ] **Step 4: Append a "Status: shipped 2026-09-01" section to the 8-29 spec**

Open `docs/superpowers/specs/2026-08-29-shell-polish-design.md`. Append the following section at the bottom of the file (after the existing "## 9. Out of scope (deliberately)" section):

```markdown

---

## Status: shipped 2026-09-01

This spec is finally implemented by the implementation plan at `docs/superpowers/plans/2026-09-01-prod-matches-demo.md`, which builds on this document's design decisions. The shipped behavior matches the original visual language section exactly, with these minor deviations:

- **Light theme is shipped, not dropped.** The 8-29 spec said `slate-dark` is the only brand palette and "the other palettes (`terracotta`, `slate`, `graphite`) ... are dropped from the spec." The shipped version keeps `slate` (the light counterpart of `slate-dark`) as the light theme and a `☀ / ☾` toggle in the topbar. The `terracotta` and `graphite` palettes are not shipped.
- **Header tabs became text-only underline buttons** instead of the originally-proposed "2px solid clay underline / 1px dotted grey underline" pattern. The visual outcome is the same; the implementation is plain `<button>` elements rather than the `@astryxdesign/TabList` chrome.
- **Theme toggle moved from sidebar to topbar** as the original spec already recommended.
- **`RepoIngestModal` is removed from the prod render path** but the file is kept in the repo for future use. `@astryxdesign/core` stays in `package.json`.
- **Fonts are Fraunces (display) + Inter (UI) + JetBrains Mono (mono)**, loaded from Google Fonts with `display=swap`.
- **Final palette tokens** are taken verbatim from `frontend/_demo/shell.html` and live at the top of `frontend/src/index.css`.
```

Save.

- [ ] **Step 5: Commit**

```bash
git add docs/superpowers/specs/2026-08-29-shell-polish-design.md
git commit -m "docs: mark 2026-08-29 shell-polish spec as shipped 2026-09-01"
```

- [ ] **Step 6: Push branch and open PR**

```bash
git push -u origin feature/prod-matches-demo
gh pr create --base main --head feature/prod-matches-demo --title "frontend: production matches slate / slate-dark editorial demo" --body "Implements the 2026-09-01 spec at docs/superpowers/specs/2026-09-01-prod-matches-demo-design.md. Production frontend now looks identical in style to frontend/_demo/shell.html. No backend, API, or feature changes. Theme toggle in topbar. RepoIngestModal kept dormant."
```

Expected: PR URL printed. Send the URL to the user and wait for explicit approval before merging. Per the global constraints, **do not merge without user approval.**
