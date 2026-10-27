# Design System - CodeCouncil Slate Workspace

<!-- impeccable:design-schema 1 -->

## Platform

Web application (desktop and mobile responsive). Dual theme: slate dark and slate light.

## Color Palette

Both themes share one slate ramp. Colour is reserved for status, agent identity and the one
primary action; everything else is a tone step or a 1px rule.

### Dark (default)

- **Canvas:** `--bg: #0b1220`
- **Surface:** `--surface: #0f172a`, `--elevated: #16213a`, `--hover: #1e293b`
- **Fields:** `--field: #0f172a`
- **Borders:** `--border: #1e293b`, `--border-md: #334155`, `--border-lg: #475569`
- **Text:** primary `#f1f5f9`, secondary `#cbd5e1`, tertiary `#94a3b8`
- **Primary action:** inverted `#f1f5f9` fill with `#0b1220` label

### Light

- **Canvas:** `--bg: #f8fafc`
- **Surface:** `--surface: #ffffff`, `--elevated: #f1f5f9`, `--hover: #e2e8f0`
- **Fields:** `--field: #ffffff`
- **Borders:** `--border: #e2e8f0`, `--border-md: #cbd5e1`, `--border-lg: #94a3b8`
- **Text:** primary `#0f172a`, secondary `#475569`, tertiary `#64748b`
- **Primary action:** `#0f172a` fill with `#f8fafc` label

### Status and agent identity (muted)

- **Approved:** dark `#4ade80` / `rgba(74,222,128,.12)`; light `#15803d` / `#dcfce7`
- **Concerned:** dark `#fbbf24` / `rgba(251,191,36,.12)`; light `#b45309` / `#fef3c7`
- **Flagged:** dark `#fb7185` / `rgba(251,113,133,.12)`; light `#be123c` / `#ffe4e6`
- **Security:** amber `#fbbf24` (dark) / `#b45309` (light)
- **Performance:** mint `#6ee7b7` (dark) / `#0f766e` (light)
- **Architecture:** azure `#93c5fd` (dark) / `#1d4ed8` (light)

Role hues appear on the 15px agent icon only, never as a tinted tile.

## Typography

- **UI sans:** Geist Variable (11, 12, 12.5, 13, 13.5, 18, 20px)
- **Code and identifiers:** Geist Mono Variable (11, 11.5, 12px) with tabular numerals
- Screen titles are 20px/600 at -0.02em; body is 13px/1.5; labels 11-12px.
- No uppercase tracked labels.

## Layout

- **Sidebar 256px:** product mark and name, repository list, ingestion form, backend status.
- **Top bar 52px:** mode switcher (Q&A Chat / Council Review), active repo pill, theme toggle.
- **Canvas:** chat 768px wide, review 832px wide, centred in the area beside the sidebar.
- **Gutters:** 20px desktop, 16px tablet and phone. One left edge per screen.
- **Radii:** 6px controls, 10px panels, 12px composer.

## Components

- **Sidebar:** 34px rows, neutral active row (fill plus a 1px border), no coloured nav pills.
- **Tabs:** segmented track with a bordered active option.
- **Chat:** assistant answers on surface panels, user messages on elevated panels, mono citation pills,
  copy action under each answer, flat grey loading bars with an opacity pulse.
- **Empty states:** a two-column composition with a short heading, a one-sentence explanation,
  three real example questions, and a treated photograph from `public/` (hidden below 860px).
- **Review:** change description form, agent role list with coloured icons, verdict banner with a 3px
  status edge, and one lane panel per agent comparing round 1 with round 2.
- **Theme:** toggle in the top bar; saved to `localStorage` under `cc_theme`; set before first paint in
  `index.html` to avoid a flash.

## Motion

- 160ms cubic-bezier(0.2, 0.8, 0.2, 1) on hover, focus and theme changes.
- No page-load entrance animation. Review results stagger in once when they arrive.
- Every animation and transition collapses under `prefers-reduced-motion: reduce`.
