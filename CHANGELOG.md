# Changelog

## 3.1.1 — 2026-11-27

### Added
- **`DESIGN_SYSTEM.md`**: the Technical UI standard (tokens, layout, components, behaviour, docs). This repo is its reference implementation.
- `AGENTS.md` with the rules for coding agents.

### Changed
- `EXTENSIONS.md` renamed to `ROADMAP.md` (the standard document set).

## 3.1.0 — 2026-11-27

### Added
- **Point range export.** The new *Points to export* field accepts `1-20`, `21-30`, `1, 5, 9`, `30-` (to the end), or a mix like `1-10, 15, 40-`. There are quick buttons for All / 1–20 / 21–30. The file name gets a range suffix (`site_1-20.txt`).
- **Batch mode.** Drop up to 20 `.ipkt` files. Merge them into one TXT or download one TXT per file as a ZIP (built-in ZIP writer, no dependencies).
- **Output options.** Separator (space / tab / comma / semicolon), column order (`P X Y Z` / `P Y X Z`), line endings (LF / CRLF). Saved automatically.
- **Data checks.** Duplicate point names are always flagged. An optional coordinate check covers Gauss–Krüger (DE), UTM, UTM with zone prefix, or custom bounds. Flagged rows are highlighted in the preview.
- **E2E tests** in real browsers: Chromium (CDP) and Firefox (WebDriver BiDi), also in CI.
- New *Warnings* and *To export* counters.

## 3.0.0 — 2026-11-27

### Fixed
- **App did nothing when opened.** The committed `ipkt_to_txt.html` had stale CSP hashes, so the browser blocked all scripts and styles. Rebuilt the file, and added `npm run verify` to catch this before it is committed again.
- The encoding fallback used Windows-1251 (Cyrillic) for every non-UTF-8 file, which garbled German umlauts (`Höhe` → `Hцhe`). Auto-detect now tells Windows-1252 and Windows-1251 apart.
- A UTF-8 character cut at the 512 KB sample boundary no longer triggers the wrong encoding guess.
- A UTF-8 BOM is stripped.

### Added
- One-drop workflow: loading a file auto-detects the encoding and columns and converts immediately.
- Live re-conversion when you change a column number or the encoding.
- Color-coded sample row that shows which column is mapped to Point / X / Y / Z. The assign target moves to the next field after each click.
- Stats panel (points, skipped, without Z) and a skipped-rows report with line numbers.
- Preview table with columns and a sticky header.
- Copy-to-clipboard button.
- Windows-1252 encoding option.
- File info panel (name, size, detected encoding).
- The theme follows the system preference by default.

### Changed
- Complete visual redesign: technical dark/light theme, monospace data, step-based layout (01 Source → 02 Mapping → 03 Output).
- The "Save settings" button was removed. The mapping and encoding are now saved automatically.
- Documentation rewritten.

## 2.0.0
- Hardened converter: CSP, input limits, strict decimals, safe DOM rendering.
