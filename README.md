<div align="center">

# ◈ IPKT → TXT

**Offline survey-point converter for `.ipkt` files**

Drop an IPKT export, get a clean `POINT X Y Z` text file. Single HTML file · zero dependencies · nothing leaves your machine.

[![check](https://github.com/Vitalii-Khomenko/IPKT-to-txt/actions/workflows/check.yml/badge.svg)](https://github.com/Vitalii-Khomenko/IPKT-to-txt/actions/workflows/check.yml)
![version](https://img.shields.io/badge/version-3.0.0-22d3ee?style=flat-square)
![runtime](https://img.shields.io/badge/runtime-browser-0d1117?style=flat-square)
![dependencies](https://img.shields.io/badge/dependencies-0-34d399?style=flat-square)
![network](https://img.shields.io/badge/network-none-a78bfa?style=flat-square)
![license](https://img.shields.io/badge/data-stays%20local-fbbf24?style=flat-square)

<img src="docs/screenshot-dark.png" alt="IPKT to TXT converter, dark theme" width="860">

</div>

---

## Quick start

1. Download **[`ipkt_to_txt.html`](ipkt_to_txt.html)**.
2. Open it in any modern browser (Chrome, Firefox, Edge, Safari). No install, no server.
3. Drop an `.ipkt` file onto the page.
4. Check the preview, then click **Download TXT**.

That's it. Encoding and column layout are detected automatically.

```
input   000001|  |      |  |      |      |           FP1.2|YXZ|  500123.45678| 5400456.78901|     101.23456|…
output  FP1.2 500123.45678 5400456.78901 101.23456
```

## Features

| | |
|---|---|
| **One-drop workflow** | Loading a file auto-detects the encoding and columns and converts it right away. |
| **Smart column detection** | Finds the `YXZ` / `XYZ` marker. Without a marker, it falls back to a statistical guess (text column plus the three largest numeric columns). |
| **Encoding auto-detect** | Detects UTF-8, Windows-1252 (Western/German: `ä ö ü ß`) and Windows-1251 (Cyrillic). You can override it by hand. |
| **Visual mapping** | The first data row shows as color-coded cells. Click a cell to assign it to Point / X / Y / Z. |
| **Live re-conversion** | Changing a column number or the encoding updates the preview right away. |
| **Validation report** | Counts points, skipped rows and points without Z, and lists each skipped line with its reason. |
| **Precision-safe** | Keeps coordinates exactly as written (no float rounding). Decimal commas become dots. |
| **Export** | Download as `.txt` or copy to the clipboard. |
| **Dark / light theme** | Follows your system theme. The toggle is remembered. |

## Output format

```
POINT_NAME X Y [Z]
```

- Single-space separated, one point per line, LF line endings, UTF-8.
- Spaces inside point names become hyphens (`2970CV 2069` → `2970CV-2069`).
- If Z is empty, the line has three fields.

## IPKT input

IPKT rows are `|`-separated, and lines starting with `#` are comments. Column numbers start at **0**:

| Field | Default column | Typical header |
|---|:---:|---|
| Point name | `6` | `<---Punktnummer---->` |
| X (Easting / Rechtswert) | `8` | `<-RechtsWert->` |
| Y (Northing / Hochwert) | `9` | `<--HochWert-->` |
| Z (Height / Höhe) | `10` | `<----Höhe---->` |

The mapping you use last is remembered in the browser.

## Security & privacy

- **No network access at all.** A strict Content Security Policy (`default-src 'none'`, `connect-src 'none'`) is embedded in the page.
- Script and styles are pinned by **SHA-256 hashes** that the build generates.
- File contents are only ever inserted as text nodes, never as HTML.
- Hard limits: 10 MB per file, 8 KB per line, 100,000 output rows.

> **Note for developers:** never edit `ipkt_to_txt.html` by hand. If its hashes stop matching its content, the browser silently blocks the whole app. Always run `npm run build` (see below).

## Development

Requires Node.js ≥ 20. No `npm install` is needed, because there are no dependencies.

```bash
npm run build    # src/ → ipkt_to_txt.html (inlines JS/CSS, computes CSP hashes)
npm test         # unit tests + build integrity test
npm run check    # build + test
npm run verify   # fails if the committed ipkt_to_txt.html is stale
```

CI (GitHub Actions) runs `check` and `verify` on every push and pull request.

```
src/
  template.html   page markup (placeholders for CSP, styles, script)
  styles.css      technical dark/light theme
  core.js         pure logic: decoding, parsing, detection, formatting
  app.js          browser UI and state
scripts/
  build.mjs       bundler + CSP hash generator (+ --check mode)
tests/
  core.test.mjs   converter logic
  build.test.mjs  artifact integrity (CSP hashes, no innerHTML, valid JS)
docs/             screenshots
```

See [`TECHNICAL_SPECIFICATION.md`](TECHNICAL_SPECIFICATION.md) for requirements, [`CHANGELOG.md`](CHANGELOG.md) for release notes, and [`EXTENSIONS.md`](EXTENSIONS.md) for the roadmap.

<details>
<summary>Light theme</summary>
<br>
<img src="docs/screenshot-light.png" alt="IPKT to TXT converter, light theme" width="860">
</details>
