# AGENTS.md

Instructions for coding agents working in this repository.

## What this is

An offline, single-file browser tool that converts `.ipkt` survey point files to TXT. Read `README.md` for the overview, `TECHNICAL_SPECIFICATION.md` for requirements and `ROADMAP.md` for open points.

## Rules

- Keep `src/core.js` free of DOM access. All parsing and formatting lives there and is unit-tested in Node.
- The release is ONE self-contained file: `npm run build` writes `ipkt_to_txt.html`. No CDN, no external requests, no analytics, no dependencies.
- Edit sources in `src/`, never `ipkt_to_txt.html`. The CSP pins inline code by SHA-256 hash, so a stale build blocks the whole app. Run `npm run check && npm run verify` before committing.
- Insert file-derived content only with `textContent`. No `innerHTML` (the build test enforces this).
- Every behaviour change needs a unit test in `tests/core.test.mjs`, and an E2E step in `tests/e2e.test.mjs` if it is UI-visible.
- Survey data is private. Use synthetic coordinates in tests, examples and screenshots (`docs/`). `*.ipkt` and `*.txt` are git-ignored.
- UI follows `DESIGN_SYSTEM.md` (Technical UI). This repo is its reference implementation: if you change a shared token or component, update `DESIGN_SYSTEM.md` too.

## Commands

```
npm run build      # src/ -> ipkt_to_txt.html
npm test           # unit + build + E2E (Chromium / Firefox, skipped if missing)
npm run verify     # committed artifact matches sources
```

## Style

- Project documents and commit messages in English. Update `CHANGELOG.md` for every user-visible change.
- Plain modern JavaScript, no frameworks, no bundler beyond `scripts/build.mjs`.
