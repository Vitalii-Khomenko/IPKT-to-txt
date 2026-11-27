# Changelog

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
