# Technical UI — Design System

> Version 1.0 · Reference implementation: [`IPKT-to-txt`](https://github.com/Vitalii-Khomenko/IPKT-to-txt) (`src/styles.css`)

The house style for small offline web tools: survey converters, calculators, field utilities. These are single-file HTML apps that open in any browser, work without internet, and never upload data.

The look is a **technical console**: dark by default, a fine background grid, monospace for every number, one cyan accent, numbered steps, and a status line that always tells the user what happened.

Copy this file into every new project and follow it. Deviate only with a reason, and write the reason down.

---

## 1. Principles

| # | Rule | What it means in practice |
|---|---|---|
| P1 | **Offline and private** | One self-contained HTML file. No CDN, fonts, analytics or network. The badge says *Offline · local only*. |
| P2 | **One action to a result** | Dropping a file must give a result right away: auto-detect everything and convert immediately. Settings refine the result; they are never required to get one. |
| P3 | **Numbers are data** | Every coordinate, count, index or file name is in the monospace font with tabular figures. Prose is in sans. |
| P4 | **Always explain the state** | The status line shows the result or the problem in one sentence. Never fail silently. |
| P5 | **Numbered flow** | The work is split into panels `01`, `02`, `03` … in the order the user acts. |
| P6 | **Show, don't hide** | Show a preview of the output before download, plus counters (points, skipped, warnings) and the reason for every skipped row. |
| P7 | **English UI** | All UI text, docs and commits are in English. Optional short summaries in other languages go in `README.<lang>.md`. |
| P8 | **Calm colour** | Grey surfaces, one accent (cyan). Colour signals *meaning* (status, data role), never decoration. |

---

## 2. Design tokens

Use these CSS custom properties. Never hard-code a colour in a component.

```css
:root {                                   /* LIGHT */
  --bg: #f4f6f9;          --grid-line: rgb(15 23 42 / 5%);
  --panel: #ffffff;       --panel-2: #f1f4f8;
  --border: #d5dce6;      --border-strong: #b4c0d0;
  --text: #0f172a;        --muted: #5b6b80;
  --accent: #0891b2;      --accent-strong: #0e7490;
  --accent-soft: rgb(8 145 178 / 10%);    --on-accent: #ffffff;
  --ok: #059669;          --warn: #b45309;  --err: #dc2626;
  --c-p: #7c3aed;  --c-x: #0891b2;  --c-y: #059669;  --c-z: #d97706;   /* data roles */
  --shadow: 0 1px 2px rgb(15 23 42 / 6%), 0 8px 24px rgb(15 23 42 / 6%);
  --mono: ui-monospace, "JetBrains Mono", "SF Mono", "Cascadia Code", Menlo, Consolas, monospace;
  --sans: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --radius: 10px;
  color-scheme: light;
}
:root[data-theme="dark"] {                /* DARK (default) */
  --bg: #07090d;          --grid-line: rgb(148 163 184 / 5%);
  --panel: #0d1117;       --panel-2: #131a23;
  --border: #1f2935;      --border-strong: #2e3b4b;
  --text: #e6edf3;        --muted: #8b98a9;
  --accent: #22d3ee;      --accent-strong: #67e8f9;
  --accent-soft: rgb(34 211 238 / 10%);   --on-accent: #041016;
  --ok: #34d399;          --warn: #fbbf24;  --err: #f87171;
  --c-p: #a78bfa;  --c-x: #22d3ee;  --c-y: #34d399;  --c-z: #fbbf24;
  --shadow: 0 0 0 1px rgb(255 255 255 / 2%), 0 12px 32px rgb(0 0 0 / 40%);
  color-scheme: dark;
}
```

### Colour roles

| Token | Use for | Never use for |
|---|---|---|
| `--accent` | Primary button, step badge, focus ring, key counter, links, status `>` prompt | Large backgrounds |
| `--ok` | Success status, the "online/offline OK" dot | Decoration |
| `--warn` | Warnings, skipped/flagged counters, flagged table rows | Errors |
| `--err` | Errors, invalid inputs (`aria-invalid`), destructive hover | Warnings |
| `--c-p / --c-x / --c-y / --c-z` | **Data roles**: point name, X/Easting, Y/Northing, Z/Height. Use them for tags, mapped cells, table headers and plot marks. | Anything that is not that data role |
| `--muted` | Labels, hints, secondary text, empty states | Values |

Add a project-specific data role only as `--c-<name>`, in both themes, and list it in the project README.

### Typography

| Style | Font | Size | Weight | Extra |
|---|---|---|---|---|
| Body | `--sans` | 15px / 1.5 | 400 | — |
| App title (`h1`) | `--mono` | 1.25rem | 700 | `letter-spacing: .02em`; arrow/symbol in `--accent` |
| Subtitle / micro-label | `--mono` or sans | 0.7–0.8rem | 500 | `UPPERCASE`, `letter-spacing: .1em`, `--muted` |
| Panel title (`h2`) | `--sans` | 0.95rem | 600 | — |
| Field label | `--sans` | 0.8rem | 500 | `--muted` |
| Input value, table, code | `--mono` | 0.82–0.9rem | 400 | `font-variant-numeric: tabular-nums` |
| Stat value | `--mono` | 1.6rem (1.3rem mobile) | 700 | tabular |

Do not load web fonts. The stacks fall back to system fonts.

### Spacing, radius, motion

- Spacing scale: **4 · 6 · 8 · 10 · 12 · 14 · 16 · 18 · 20 px**. Panel padding is 18px. Gaps are 10px in grids and 16px between panels.
- Radius: panels and drop zone `--radius` (10px); inputs, buttons, tiles and tables 8px; cells and tags 4–6px; badges `999px`.
- Motion: only `0.12–0.2s` transitions on colour, border or shadow, plus `scale(1.01)` on drag-over. Respect `prefers-reduced-motion`.
- Background: `--bg` plus a 32px grid made from two `linear-gradient`s in `--grid-line`.

---

## 3. Layout

```
┌──────────────────────────────────────────────────────────────┐
│ ◈ APP → NAME          [● OFFLINE · LOCAL ONLY] [Light mode]  │  topbar
│   SUBTITLE IN CAPS                                           │
├──────────────────────────────────────────────────────────────┤
│ > Status line: what happened, in one sentence.               │  status (aria-live)
├────────────────────────┬─────────────────────────────────────┤
│ 01 Input               │ 02 Settings / mapping               │  .layout  5fr | 7fr
├────────────────────────┴─────────────────────────────────────┤
│ 03 Options (.panel-wide)                                     │
├──────────────────────────────────────────────────────────────┤
│ 04 Output: stat tiles · controls · actions · preview table   │
└──────────────────────────────────────────────────────────────┘
           Runs fully offline in your browser. …                  footer
```

- `.shell`: `width: min(1120px, 100%)`, centred, padding 20px (12px on mobile), with safe-area insets.
- `.layout`: CSS grid `minmax(0,5fr) minmax(0,7fr)`, gap 16px. It becomes 1 column at **≤ 860px**.
- `.panel-wide` spans both columns. Results always go at the bottom, full width, or in the right column when the tool is a calculator with a sticky result (`position: sticky; top: 12px` above 980px).
- Breakpoints: **860px** (one column), **520px** (compact mobile: 2-column stat grid, full-width buttons, subtitle hidden).

---

## 4. Components

Class names are part of the standard. Use them as written.

### 4.1 Topbar
`header.topbar > .brand (.brand-mark ◈ + h1 + .brand-sub) + .topbar-right (.badge + theme button)`

- `.brand-mark`: 40×40 square, `--accent-soft` fill, 35 % accent border, glyph `◈` in `--accent`.
- Title pattern: `INPUT → OUTPUT` or a short tool name in mono. Subtitle: what the tool is, in caps.
- `.badge` with a `.dot.ok` (glowing green) and the text **Offline · local only**.
- Theme button: `.button.ghost.small`. Its label names the *other* theme ("Light mode" while dark).

### 4.2 Status line
`p#status.status[role=status][aria-live=polite][data-status=info|success|warning|error]`

- Mono 0.85rem, 3px left border, with a prefix glyph from CSS `::before`: `>` info (accent), `✓` success, `!` warning, `✕` error.
- One sentence, ending with a full stop. Pattern: **what happened — numbers — next step**.
  ✓ `Loaded site.ipkt — 57 point(s) converted with auto-detected columns. Check the preview, then download.`
  ✕ `Range "5-2" goes backwards. Write it as 2-5.`
- Error text says how to fix the problem. Never just say "Error".

### 4.3 Panel and step
`section.panel > header.panel-head > span.step "01" + h2 + [.push action]`

- `.step`: mono 0.75rem bold, accent text on `--accent-soft`, radius 6px, always two digits.
- A secondary action for the panel (e.g. *Auto-detect*) goes at the right of the head (`.push`).

### 4.4 Fields
`label.field > text + input|select`

- Inputs: min-height 40px, `--panel-2` fill, `--border-strong`, mono value. Focus: accent border plus a 3px `--accent-soft` ring.
- Invalid: set `aria-invalid="true"` (red border). Never only colour: the status line explains why.
- Field groups: `.options-grid` (`repeat(auto-fit, minmax(170px,1fr))`) or a fixed `.mapping-grid` with 4 columns (2 on mobile).
- A data-role field starts with a `.tag.tag-p|x|y|z` chip (`PT`, `X`, `Y`, `Z`).
- Under a group, a `.helper` (muted 0.85rem) gives one sentence of help with `<code>` examples.

### 4.5 Buttons
| Class | Use |
|---|---|
| `.button` | Neutral action (Convert, Copy). Hover: accent border and text. |
| `.button.primary` | **One per screen**: the main result action (*Download TXT*). Accent fill, glow on hover. |
| `.button.ghost` | Low-emphasis actions (Cancel, quick chips, theme). |
| `.button.danger` | Destructive (Clear). Red only on hover. |
| `.small` | Panel-head actions and chips (32px). |

Disabled: `opacity .4`, `cursor: not-allowed`. Buttons are disabled until they can do something; never hide them. Order: *Process → **Primary** → Copy → Cancel → Clear*.

### 4.6 Drop zone
`button.drop-zone` with ⇪ icon, bold title (*Drop .ext files here*) and a mono hint (*or click to browse · limits*). Dashed border, with a radial accent glow at the top. On drag-over: accent border plus `scale(1.01)`. With a file loaded: `.has-file` (solid border, lower height). Below it goes `dl.file-info` (File / Size / Encoding), as a 1px-gap grid.

### 4.7 Stat tiles
`.stats > .stat > .stat-value + .stat-label`

- 3–5 tiles. The **key** count (what will be exported) is accent-coloured with an accent-tinted border.
- Counters that signal problems (Skipped, Warnings) get `.warn` when they are above 0.
- Labels are mono, uppercase, letter-spaced, 0.7rem.

### 4.8 Lists of problems
`details.issues > summary "N row(s) skipped — show details" + ul`. Warn-tinted background, collapsed by default, max 25 items, then "… and N more". Items read as `Line 12: reason` or `#7 P12: reason`.

### 4.9 Preview table
`.table-scroll > table.preview`: mono, tabular, sticky `thead` on `--panel`, uppercase 0.7rem headers coloured by data role, 5px × 12px cells, row hover `--accent-soft`, max-height 420px.

- The first column is `#` (muted, right-aligned), the position the user can refer to.
- Show at most 50 rows, then a `tr.more` row: "… N more row(s) in the download".
- Empty state: `tr.empty` with centred muted text ("Waiting for input…").
- Flagged rows (`tr.flagged`) use `--warn` text and give the reason in `title`.

### 4.10 Other
- **Sample cells** (`.sample-cell > .idx + .val`): a clickable index/value chip. A mapped cell takes its role colour.
- **Progress**: a 4px bar in `--accent`, shown only while working.
- **Plot / SVG**: `--panel-2` background, `--border`, radius 8px. Mark colours come from the data-role tokens, set through `style` so the theme applies. Add a legend below with the same marks.
- **Footer**: centred mono 0.72rem muted: *Runs fully offline in your browser. No uploads, no tracking.*

---

## 5. Behaviour standards

1. **Theme**: follow `prefers-color-scheme` until the user toggles, then keep the choice in `localStorage` (`<app>Theme`). Set `<html data-theme="dark">` in the template so there is no flash.
2. **Persistence**: remember settings (mapping, options) automatically. No "Save settings" button.
3. **Live update**: re-compute on `input` with a debounce of 200–300ms. The *Process/Convert* button stays as an explicit re-run.
4. **Download names**: `<input-base>[_<suffix>].<ext>`, sanitised, max 120 characters. Add a suffix whenever the content is a subset (e.g. `_1-20`).
5. **Keyboard**: everything works with Tab and Enter, `:focus-visible` ring on every control, Enter in a filename or range field downloads.
6. **Limits**: state the limits in the drop hint (size, count). Reject a file with a reason; never truncate silently.

---

## 6. Accessibility checklist

- [ ] Text contrast is at least 4.5:1 in both themes (the tokens above pass, so keep them).
- [ ] The status line is `role=status aria-live=polite`.
- [ ] Every input has a `<label>`. Icon-only things have `aria-label`, and decorative glyphs have `aria-hidden`.
- [ ] Invalid fields use `aria-invalid`, and the message is in the status line.
- [ ] `prefers-reduced-motion` turns off transitions.
- [ ] Touch targets are at least 40px (32px only for secondary chips).

---

## 7. Technical rules (security is part of the design)

- **Single file**: build from `src/` into one HTML file with inline CSS and JS. Never edit the built file by hand.
- **CSP** in the page: `default-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'`. Prefer **sha256 hashes** for the inline script and style over `'unsafe-inline'`, and verify them in tests.
- **Untrusted text** (file contents, names) goes only through `textContent`. No `innerHTML`, no inline handlers.
- Logic lives in a DOM-free module tested in Node. UI code only wires up the DOM.
- **Verify the build in CI**: the built file must match the sources (`--check` mode).
- **E2E**: a headless browser test loads a synthetic file and asserts that there are no console or CSP errors.

---

## 8. Documentation standard

Every project has the same document set, in English:

| File | Content |
|---|---|
| `README.md` | Centred header (`◈ NAME`, one-line pitch, shields: version, CI, runtime, dependencies 0, network none), dark screenshot, then **Quick start** (numbered, ≤ 5 steps) → **Features** (2-column table, bold feature name) → input/output format with code blocks → **Security & privacy** → **Development** (commands, project tree) → light screenshot in `<details>`. |
| `TECHNICAL_SPECIFICATION.md` | Header `> Name · vX.Y.Z`. Goal → ASCII architecture diagram → **Functional requirements** table with `F1…` IDs → **Security requirements** with `S1…` → quality gates (commands) → known failure modes. |
| `CHANGELOG.md` | `## X.Y.Z — YYYY-MM-DD`, then `### Fixed / Added / Changed`, each bullet starting with a **bold summary**. |
| `ROADMAP.md` | `✅ Done in X.Y` · `Next` (checkboxes) · `Later` · `Out of scope`. |
| `DESIGN_SYSTEM.md` | This file, unchanged. |
| `AGENTS.md` | Rules for coding agents. It must say "UI follows DESIGN_SYSTEM.md". |
| `docs/screenshot-dark.png`, `docs/screenshot-light.png` | 1280px wide, taken with **synthetic data only**. |

Writing style: short sentences, active voice, present tense. Units after numbers (`5 m`, `10 MB`). Code, file names and formats go in backticks. No marketing words.

**Privacy**: screenshots, samples, tests and README examples use invented coordinates (e.g. E `500000`, N `5400000` ± a few hundred metres). Real survey data stays in a git-ignored folder (`private/`, `*.ipkt`).

---

## 9. New-project checklist

- [ ] Copy the tokens (§2) and the components you need (§4) into `src/styles.css`.
- [ ] Topbar, status line, numbered panels and footer are in place (§3).
- [ ] The drop zone loads and processes in one step (P2).
- [ ] One `.primary` button, and the result has a preview plus counters.
- [ ] Dark and light themes both checked, plus mobile at 375px.
- [ ] CSP, `textContent` only, built single file, `--check` in CI.
- [ ] README, spec, changelog, roadmap and screenshots made with synthetic data.
