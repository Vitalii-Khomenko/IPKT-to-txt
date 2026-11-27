# Roadmap

The app stays **offline and dependency-free**. Every item below must keep that privacy and security model.

## ✅ Done in 3.0.0

- Skipped-row report with line numbers
- Western (Windows-1252) encoding detection
- Live preview and automatic conversion
- Stale-artifact guard (`npm run verify`)
- CI: GitHub Action runs `check` + `verify` on every push

## Next

- [ ] **Browser E2E tests.** Headless Chromium and Firefox: file pick, drag and drop, mapping clicks, download.
- [ ] **Output options.** Selectable separator (space / tab / comma / semicolon), column order (`P Y X Z`) and CRLF line endings.
- [ ] **Batch mode.** Convert several `.ipkt` files at once and download a merged file or one file per input.
- [ ] **Range checks.** Optional warnings for X/Y outside an expected zone (e.g. Gauss–Krüger / UTM band) and for duplicate point names.

## Later

- [ ] CSV / GeoJSON export (needs coordinate-system metadata and spreadsheet-injection safety).
- [ ] Mapping presets (save, name, import and export).
- [ ] Streaming parser for files over 10 MB, in a worker with a reviewed CSP change.
- [ ] Installable PWA for offline use on tablets in the field.

## Out of scope (needs a new security review)

Cloud storage, telemetry, analytics, server-side conversion, user-defined scripts or regular expressions.
