EXTENSIONS and Roadmap

This file lists possible next features, priority, estimated effort, and short notes.

1) Column autodetect improvements (priority: high, effort: small)
- Improve heuristics, add tunable token list (e.g., detect 'YXZ','YX','YXZ-..'), add manual tap-to-select sample parts.
- Notes: heuristic now prefers YXZ-like anchors; mapping-uniqueness validation added. Tap-to-select is the next-highest value feature (small effort) and will eliminate most detection errors on mobile.

2) Encoding detection and robust decoding (priority: high, effort: small)
- Add byte-order-mark handling, detect common encodings (UTF-8/CP1251) automatically or let user choose. (UI already exposes an Encoding selector with Auto/UTF-8/Windows-1251.)

3) Streaming parsing for very large files (priority: high, effort: medium)
- Implement chunked parsing via File.slice() + TextDecoder to decode progressively and emit parsed lines to a worker or stream.
- Notes: prevents OOM on mobile; more complex to test. This is next after tap-to-select for resilience on low-memory devices.

4) Node.js CLI for batch conversion (priority: high for desktop users, effort: small)
- Simple script reading files from folder and writing .txt outputs. Use streams, support encoding option.

5) Tap-to-select sample UI (priority: high, effort: small)
- Allow user to tap a sample column cell to set col index immediately. Recommended next change — highest user ROI for mobile and reduces the need for heuristic tuning.

6) Unit tests and CI (priority: medium, effort: medium)
- Add parser unit tests, run in GitHub Actions on push and PR.

7) CSV / Excel (XLSX) export and delimiter options (priority: low, effort: small)
- Export results as CSV or XLSX, allow choosing decimal delimiter and column separator.

8) Multi-file browser batch (priority: low, effort: medium)
- Allow selecting multiple files in the UI and download a ZIP with all converted TXT files (requires JSZip or similar).

9) Localization (priority: low, effort: small)
- Add i18n for English/Russian UI strings.

10) Security audit & fuzz testing (priority: low, effort: medium)
- Fuzz parser with random inputs to ensure no crashes and robust error handling.

