IPKT → TXT Converter (browser)

Small browser-based tool to parse .ipkt survey/point files and export a simple TXT file with the fields:
- Punktnummer
- RechtsWert (X)
- HochWert (Y)
- Hohe (Z)

This project contains:
- `ipkt_to_txt.html` — main web UI (file picker + drag & drop). Mobile-optimized (tuned for Samsung A55).
- `2970_R.ipkt` — example input file (included for testing).
- `Results.txt` — example output line.

Quick usage
1. Open `ipkt_to_txt.html` in a modern browser (Chrome on Android recommended for Samsung A55).
2. Use the file picker (or drag & drop on desktop) to select a `.ipkt` file.
3. Use the four zero-based column inputs to select which pipe-separated columns hold Punktnummer, X, Y and Z. You can also try `Auto-detect` to let the app guess (it attempts to anchor on a 'YXZ' code when present).
4. Tap `Process` to parse and preview up to the first 50 lines.
5. Tap `Download TXT` to save the parsed file (default name auto-filled from the input file).

Behavior and assumptions
- The parser expects data rows separated by the `|` character. The app provides column inputs so you can adapt to different `.ipkt` formats.
- Punktnummer normalization: internal whitespace is replaced with a hyphen (`-`) and leading/trailing hyphens are removed (e.g. `2970CV 2069` → `2970CV-2069`).
- If `Hohe` (Z) is missing in a row, the output line will end with an empty field.

Key features added recently
- Column Auto-detect: a heuristic that now prefers anchors where a Y/X/Z code (like `YXZ`, `YX`, `XYZ`) appears; it scores candidate anchors and chooses the most plausible mapping. The app still falls back to general heuristics if no good anchor is found.
- Mapping validation: the UI enforces that the four selected column indexes are unique. If duplicate indexes are used the app shows a clear error in the meta area and blocks processing or saving settings.
- Encoding selector: choose `Auto` (try UTF-8 then CP1251), `UTF-8` or `Windows-1251`.
- Mobile improvements: layout tuned for small screens (Samsung A55). The column number inputs display narrow (≈2 digits) widths on small screens and the `Auto-detect` button is placed below the inputs and centered for easy tapping.
- Progress and Cancel: file read progress is shown with a progress bar and you can cancel a running read.
- Blob/revocation: Blob URLs are reused/revoked to reduce memory leaks on long sessions.
- Sample raw row preview: shows the first data row annotated with zero-based indexes to help selecting correct columns.

Safety and performance
- The UI warns before processing files larger than 10 MB to avoid memory pressure on phones.
- The code reuses and revokes Blob URLs so the browser doesn't leak memory when creating downloads.
- No network calls are made — the tool runs fully offline in the browser.

Security and validation checks
- Input safety: the app reads local files only via the browser File API. No file data is sent over the network.
- Memory handling: large files (>10 MB) trigger a user warning. Blob URLs are revoked after use to avoid memory leaks.
- Sanitization: Punktnummer values are normalized (whitespace -> hyphen) and control characters are removed. The parser ignores lines starting with `#`.
- Validation: the app prevents duplicate column selections and surfaces a clear UI message if mapping is invalid.
- Error handling: FileReader errors and aborts are handled and user-visible messages are displayed in the UI.

Known limitations
- Very large or maliciously crafted files may still cause browser instability on low-end devices; for heavy/batch workloads use a Node.js CLI (see roadmap).

Customization
- To change which columns are used, update the four numeric inputs in the UI or use Auto-detect and verify the mapping via the "Sample raw row".
- To change Punktnummer normalization (different separator, remove punctuation), edit `normalizePunkt` in `ipkt_to_txt.html`.

Developer: quick test server (Windows PowerShell)
- Serve the folder locally and open `http://localhost:8000/ipkt_to_txt.html`:
```powershell
# from repository root
python -m http.server 8000
# then open http://localhost:8000/ipkt_to_txt.html in your phone or browser
```

Troubleshooting
- If download doesn't start on Android, check the browser's download permissions and the Downloads folder.
- If parsing returns no rows, confirm your `.ipkt` file uses `|` separators and that the data columns match the selected indexes.
- If Auto-detect chooses wrong columns:
  - Inspect the `Sample raw row` (it shows `[index] value` pairs). Use these zero-based indexes to set the four inputs manually.
  - Save settings and re-run Process.
- If you see "Invalid mapping: duplicate column indexes are not allowed.", correct duplicate indexes (each of the four inputs must be unique), then Save or Process again.
- To verify memory behaviour: open browser DevTools (desktop) and observe memory while processing a large file. Blob URLs are revoked by the app after downloads.

License
MIT

Next steps I can implement for you:
- Add a tap-to-select UI for the sample row (recommended for mobile — lets you tap a sample cell to set the corresponding column index).
- Implement streaming/chunked parsing for huge files to avoid OOM on low-memory devices.
- Provide a Node.js CLI for batch conversion and automated workflows.

