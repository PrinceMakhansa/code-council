# Astryx Hybrid Adoption — Pass 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace hand-rolled widgets in `RepoIngestModal` and `Header` with Astryx design-system components re-themed onto the existing mission-control CSS token system.

**Architecture:** CSS-variable bridge with explicit cascade layers (`reset < astryx-base < cc-overrides`, existing unlayered `index.css` always wins). Astryx imports isolated to two converted files plus one new stylesheet so rollback is trivial. No StyleX authoring.

**Tech Stack:** React 19.2, Vite 8, `@astryxdesign/core` (pinned), `@astryxdesign/theme-neutral`, plain CSS cascade layers, GSAP (untouched), Phosphor icons.

**Spec:** `.docs/superpowers/specs/2026-08-23-astryx-hybrid-adoption-design.md`

## Global Constraints

- **No commits until Task 5.** Per Prince (2026-08-23): commit once after all code is done; spec + plan docs ride along in that commit. Do NOT run any `git commit` in Tasks 1–4.
- Work happens on branch `feature/astryx-hybrid-pass1` created in Task 1.
- Pin exact dependency versions (`--save-exact`) — library is beta.
- `@stylexjs/stylex` is installed as a peer dep only; never imported in source.
- Layer order declared exactly once in `src/lib/astryx.css`: `@layer reset, astryx-base, cc-overrides;`
- Existing `index.css` stays unlayered and must never regress visually.
- Testing note (deviation from default TDD): this repo has **no JS test infrastructure** (no vitest/jest; scripts are dev/build/lint/preview only). Verification per approved spec = `npm run lint`, `npm run build`, and the manual checklists in each task. Setting up a JS test framework is out of scope for this pass.
- Astryx is beta: before using any component, read its installed `.d.ts` typings + docs page (steps included) and adapt the provided sketches 1:1 if prop names differ. Behavior in the sketches is the contract; prop spellings are not.
- Backend must be reachable for manual ingest testing (`uvicorn backend.api.main:app`) OR skip live-ingest checks and verify UI states only.

---

### Task 1: Branch, dependencies, token bridge, import order

**Files:**
- Create: `frontend/src/lib/astryx.css`
- Modify: `frontend/src/main.jsx`
- Modify: `frontend/package.json` (via npm)

**Interfaces:**
- Produces: `src/lib/astryx.css` defining `cc-overrides` layer that maps Astryx theme tokens onto existing `index.css` vars. All later tasks rely on this being imported before `index.css`.

- [ ] **Step 1: Create feature branch**

```bash
git checkout -b feature/astryx-hybrid-pass1
```

- [ ] **Step 2: Install packages with exact pins**

Run from `frontend/`:

```bash
npm install --save-exact @astryxdesign/core @stylexjs/stylex @astryxdesign/theme-neutral
```

Record installed versions (needed for the final commit message body):

```bash
node -e "const p=require('./package.json'); console.log(p.dependencies)"
```

- [ ] **Step 3: Read the installed theme's token names**

```bash
Get-Content node_modules/@astryxdesign/theme-neutral/theme.css | Select-String "^\s*--"
```

List every custom property name. These are authoritative; do not guess token names.

- [ ] **Step 4: Create the bridge stylesheet**

Create `frontend/src/lib/astryx.css`. Structure below is fixed; fill the right-hand side of each bridge line with the matching existing var from `frontend/src/index.css:10-53` (dark) / `:55+` (light), left-hand side with real token names from Step 3. Every color/radius/font token the theme defines gets mapped; leave spacing/motion tokens at neutral defaults unless they visibly clash:

```css
/* Astryx integration: layered imports + token bridge to cc design system.
   Layer order is deliberate: our unlayered index.css always overrides astryx-base. */
@layer reset, astryx-base, cc-overrides;

@import '@astryxdesign/core/reset.css' layer(reset);
@import '@astryxdesign/core/astryx.css' layer(astryx-base);
@import '@astryxdesign/theme-neutral/theme.css' layer(astryx-base);

@layer cc-overrides {
  :root,
  [data-theme="dark"] {
    /* example shape — replace both sides from Step 3 + index.css:
    --astryx-color-bg: var(--bg);
    --astryx-color-surface: var(--surface);
    --astryx-border-subtle: var(--border);
    --astryx-text-primary: var(--text);
    --astryx-radius-md: var(--r-md);
    --astryx-font-sans: var(--font-sans);
    */
  }

  [data-theme="light"] {
    /* same token set, light values from index.css light block */
  }
}
```

- [ ] **Step 5: Import order in main.jsx**

`frontend/src/main.jsx` currently imports `./index.css` at line 5. Add the Astryx stylesheet immediately before it:

```jsx
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './lib/astryx.css'
import './index.css'
import App from './App.jsx'
```

- [ ] **Step 6: Verify nothing regressed**

```bash
npm run lint
npm run build
npm run dev   # manual: chat view + review view render identically in dark AND light; toggle still works
```

Expected: lint clean, build succeeds, zero visual difference on screens that use no Astryx components yet (reset.css is confined to `layer(reset)`; index.css is unlayered so it wins everywhere they overlap).

---

### Task 2: Convert MagneticButton to a span-based Magnetic wrapper

The current component renders its own `<button>`; Astryx `Button` also renders a button, so wrapping would nest buttons (invalid HTML, broken focus). Convert the wrapper to animate a `<span>` around whatever children it gets. File name stays (single consumer is converted in Task 3).

**Files:**
- Modify: `frontend/src/components/MagneticButton.jsx` (whole file)

**Interfaces:**
- Consumes: nothing new.
- Produces: `MagneticButton({ children, className, disabled })` — renders `<span class="{className}">{children}</span>` with GSAP magnetism on the span. No longer renders a `<button>`; consumers own the interactive element.

- [ ] **Step 1: Rewrite the component**

Replace the entire return/render of `frontend/src/components/MagneticButton.jsx` (GSAP hook block lines 7–36 stays identical except `ref` now points at the span):

```jsx
import { useRef } from 'react';
import { gsap, useGSAP } from '../lib/gsapSetup';

export default function MagneticButton({ children, className = '', disabled }) {
  const ref = useRef(null);

  useGSAP((context, contextSafe) => {
    const el = ref.current;
    if (!el || disabled) return;

    const mm = gsap.matchMedia();
    mm.add('(pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
      const xTo = gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3' });
      const yTo = gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3' });
      const clamp = gsap.utils.clamp(-6, 6);

      const onMove = contextSafe((e) => {
        const box = el.getBoundingClientRect();
        xTo(clamp((e.clientX - (box.left + box.width / 2)) * 0.22));
        yTo(clamp((e.clientY - (box.top + box.height / 2)) * 0.22));
      });
      const reset = contextSafe(() => {
        xTo(0);
        yTo(0);
      });

      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerleave', reset);
      return () => {
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerleave', reset);
      };
    });

    return () => mm.revert();
  }, { scope: ref, dependencies: [disabled] });

  return (
    <span ref={ref} className={className}>
      {children}
    </span>
  );
}
```

Note: `type`, `disabled`, and spread props are gone from the wrapper (the consumer's Button owns them). The old `.btn-inner` span disappears; if `btn-primary` styling depended on it, carry equivalent rules over to the new span in `index.css` (search `btn-inner` there first).

- [ ] **Step 2: Verify compile-only (full visual check happens in Task 3 when the modal consumes it)**

```bash
npm run lint
npm run build
```

Expected: both clean. The app may show the modal slightly broken at this point (old consumer passes `type="submit"` which is now ignored) — acceptable mid-plan state, fixed next task.

---

### Task 3: Convert RepoIngestModal to Astryx Dialog stack

**Files:**
- Modify: `frontend/src/components/RepoIngestModal.jsx` (whole file)

**Interfaces:**
- Consumes: `MagneticButton` from Task 2 (span wrapper); `ingestRepository(path, repoId)` from `../services/api` unchanged; Astryx `Dialog`, `DialogHeader`, `Field`, `FieldLabel`, `TextInput`, `SegmentedControl`, `SegmentedControlItem`, `Button`.
- Produces: same external props `RepoIngestModal({ isOpen, onClose, onRepoIngested })`; state logic unchanged.

- [ ] **Step 1: Dump real component APIs**

No CLI is installed (per spec). Get authoritative props from the installed package's TypeScript declarations:

```powershell
Get-ChildItem -Recurse node_modules/@astryxdesign/core -Include *.d.ts | Select-String -Pattern "Dialog|Field|TextInput|SegmentedControl|Button" -List | Select-Object Path
```

Then read the `.d.ts` for each component (Dialog, DialogHeader, Field, FieldLabel, TextInput, SegmentedControl, SegmentedControlItem, Button) and cross-check the docs pages (`https://astryx.atmeta.com/components/<Name>`). If controlled-open props are named differently from the sketch below (e.g. `open` vs `isOpen`, event names like `onValueChange` vs `onChange`), adapt names in Step 2 keeping behavior identical.

- [ ] **Step 2: Rewrite the component**

Full replacement for `RepoIngestModal.jsx` (state/handler logic lines 6–47 of current file is preserved verbatim; only JSX changes):

```jsx
import { useState } from 'react';
import { GithubLogo, FolderSimple } from '@phosphor-icons/react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Field, FieldLabel } from '@astryxdesign/core/Field';
import { TextInput } from '@astryxdesign/core/DataInput';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import { Button } from '@astryxdesign/core/Button';
import { ingestRepository } from '../services/api';
import MagneticButton from './MagneticButton';

export default function RepoIngestModal({ isOpen, onClose, onRepoIngested }) {
  const [sourceType, setSourceType] = useState('github');
  const [inputPath, setInputPath] = useState('');
  const [customRepoId, setCustomRepoId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleIngest = async (e) => {
    e.preventDefault();
    if (!inputPath.trim()) {
      setError('Provide a GitHub URL or directory path.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      let derivedRepoId = customRepoId.trim();
      if (!derivedRepoId) {
        const cleaned = inputPath.trim().replace(/\/+$/, '').replace(/\.git$/, '');
        const parts = cleaned.split('/');
        derivedRepoId = parts[parts.length - 1] || 'repo';
      }

      const res = await ingestRepository(inputPath.trim(), derivedRepoId);
      setSuccessMsg(`Indexed ${res.chunks || 0} chunks for ${res.repo_id}`);
      onRepoIngested(res.repo_id);
      setTimeout(() => {
        onClose();
        setSuccessMsg('');
      }, 1500);
    } catch (err) {
      setError(err.message || 'Failed to ingest repository.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onClose={onClose}>
      <DialogHeader title="Connect repository" description="Index code chunks into the vector store" />
      <form onSubmit={handleIngest} style={{ display: 'grid', gap: 14 }}>
        <SegmentedControl value={sourceType} onChange={setSourceType} disabled={loading}>
          <SegmentedControlItem value="github" label="GitHub URL" />
          <SegmentedControlItem value="local" label="Local path" />
        </SegmentedControl>

        <Field>
          <FieldLabel htmlFor="modal-repo-path">
            {sourceType === 'github' ? 'Repository URL' : 'Folder path'}
          </FieldLabel>
          <TextInput
            id="modal-repo-path"
            value={inputPath}
            onChange={(e) => setInputPath(e.target.value)}
            placeholder={sourceType === 'github' ? 'https://github.com/pallets/flask' : 'D:/projects/my-repo'}
            disabled={loading}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="modal-repo-id">Identifier</FieldLabel>
          <TextInput
            id="modal-repo-id"
            value={customRepoId}
            onChange={(e) => setCustomRepoId(e.target.value)}
            placeholder="Optional, derived from the path"
            disabled={loading}
          />
        </Field>

        {error && <div className="inline-msg err" role="alert">{error}</div>}
        {successMsg && <div className="inline-msg ok" role="status">{successMsg}</div>}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <Button variant="ghost" onClick={onClose} disabled={loading}>Cancel</Button>
          <MagneticButton>
            <Button type="submit" variant="primary" disabled={loading} icon={
              sourceType === 'github'
                ? <GithubLogo size={13} weight="regular" />
                : <FolderSimple size={13} weight="regular" />
            }>
              {loading ? (sourceType === 'github' ? 'Cloning' : 'Indexing') : 'Index'}
            </Button>
          </MagneticButton>
        </div>
      </form>
    </Dialog>
  );
}
```

Adjust per Step 1 reality: import paths use category subpaths (`@astryxdesign/core/<Category>`) — confirm exact category casing from CLI output or `node_modules/@astryxdesign/core/package.json` exports map; `icon` may be a child instead of a prop; `variant` names may differ (`secondary`/`primary`). The early-return `if (!isOpen) return null;` is intentionally dropped — Dialog handles closed state internally; if Step 1 shows the Dialog mounts content even when closed, restore the guard above the `return`.

- [ ] **Step 3: Verify**

```bash
npm run lint
npm run build
npm run dev
```

Manual checklist:
- Open modal from sidebar: scrim + panel render themed like mission control (dark near-black, hairline borders), NOT neutral-theme colors (that would mean the cc-overrides bridge missed tokens).
- Esc closes; clicking outside closes; Tab cycles only inside the dialog; focus returns to opener on close.
- Empty submit shows error alert; valid GitHub URL ingest succeeds end-to-end (backend running) or error path renders correctly (backend down).
- Dark AND light themes both correct; reduced-motion ON removes magnet effect.

---

### Task 4: Convert Header tabs to TabList

**Files:**
- Modify: `frontend/src/components/Header.jsx` (whole file)

**Interfaces:**
- Consumes: Astryx `TabList`, `Tab`.
- Produces: same props `Header({ activeTab, setActiveTab, activeRepo, onMenu })`; `App.jsx` untouched.

- [ ] **Step 1: Confirm real component API**

Read `TabList`/`Tab` typings in `node_modules/@astryxdesign/core` (`.d.ts`, same method as Task 3 Step 1) plus `https://astryx.atmeta.com/components/TabList`. Confirm how selection is controlled (likely `selectedTab`/`onSelectTab` or similar) and adapt names in Step 2.

- [ ] **Step 2: Rewrite Header nav**

```jsx
import { ChatCircleText, Scales, List } from '@phosphor-icons/react';
import { TabList, Tab } from '@astryxdesign/core/Tabs';

const TABS = [
  { id: 'chat', label: 'Q&A Chat', Icon: ChatCircleText },
  { id: 'review', label: 'Council Review', Icon: Scales },
];

export default function Header({ activeTab, setActiveTab, activeRepo, onMenu }) {
  return (
    <header className="topbar">
      <button type="button" className="menu-btn" onClick={onMenu} aria-label="Toggle navigation">
        <List size={15} weight="bold" />
      </button>

      <nav className="tab-switcher" aria-label="Workspace view">
        <TabList selectedTab={activeTab} onSelectTab={setActiveTab}>
          {TABS.map(({ id, label, Icon }) => (
            <Tab key={id} id={id} label={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Icon size={14} weight={activeTab === id ? 'bold' : 'regular'} />
                <span>{label}</span>
              </span>
            } />
          ))}
        </TabList>
      </nav>

      <div className="topbar-meta" title={`Active Repository: ${activeRepo || 'None'}`}>
        repo: {activeRepo || 'none'}
      </div>
    </header>
  );
}
```

Adapt prop names per Step 1. If `label` accepts only strings, put the icon+label node as `children` of `Tab` instead.

- [ ] **Step 3: Verify**

```bash
npm run lint
npm run build
npm run dev
```

Manual: tab switching works both by click and keyboard (arrow keys per WAI-ARIA tabs pattern); active styling matches mission-control look in both themes; mobile layout (sidebar drawer open) unaffected.

---

### Task 5: Full regression pass, single commit, PR doc

**Files:**
- Create: `.docs/pr-docs/003-astryx-hybrid-pass1.md`
- Commit includes: all modified files above + `.docs/superpowers/specs/2026-08-23-astryx-hybrid-adoption-design.md` + this plan file

- [ ] **Step 1: Full verification matrix**

```bash
npm run lint     # expected: clean
npm run build    # expected: success
npm run dev
```

Manual sweep (both themes):
1. Chat view: ask a question, answer streams, citations render — unchanged from pre-branch state.
2. Review view: agent lanes + verdict render — unchanged.
3. Sidebar: repo list, theme toggle, health dot — unchanged.
4. Modal: full Task 3 checklist again.
5. Header tabs: full Task 4 checklist again.
6. Reduced-motion ON: no entry animations, no magnet effect, everything functional.

- [ ] **Step 2: Write PR doc**

Create `.docs/pr-docs/003-astryx-hybrid-pass1.md` following the numbering/format of `001-rag-core-pipeline.md`: what changed, why (hybrid adoption decision 2026-08-23), pinned dependency versions from Task 1 Step 2, rollback notes (delete `src/lib/astryx.css` + revert three files).

- [ ] **Step 3: Single commit**

```bash
git add frontend/package.json frontend/package-lock.json frontend/src/lib/astryx.css frontend/src/main.jsx frontend/src/components/MagneticButton.jsx frontend/src/components/RepoIngestModal.jsx frontend/src/components/Header.jsx .docs/superpowers/specs/2026-08-23-astryx-hybrid-adoption-design.md .docs/superpowers/plans/2026-08-23-astryx-hybrid-adoption.md .docs/pr-docs/003-astryx-hybrid-pass1.md
git status   # confirm nothing unintended staged
git commit -m "frontend: adopt astryx components for ingest modal and header tabs"
```

- [ ] **Step 4: Push and open PR**

```bash
git push -u origin feature/astryx-hybrid-pass1
gh pr create --base main --fill
```

Merge via PR per AGENTS.md even though solo.
