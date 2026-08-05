# Technical Specification

## Goal

Convert trusted local IPKT point files into TXT output while keeping data on the device and defending the browser application from malformed or hostile input.

## Functional requirements

- Accept one file with an <code>.ipkt</code> extension and a maximum size of 10 MB.
- Decode UTF-8 and Windows-1251 input.
- Parse non-comment, pipe-separated records.
- Require a unique, non-negative integer mapping for point name, X, Y, and Z.
- Require finite strict decimal X and Y coordinates; permit an empty Z value.
- Normalize internal point-name whitespace to hyphens.
- Export valid records as <code>POINT X Y [Z]</code> without changing numeric precision.
- Provide manual mapping, YXZ marker auto-detection, and sample-cell assignment.

## Security requirements

- Do not send file contents over the network.
- Do not insert file-derived content as HTML or inline event handlers.
- Enforce file, line, sample, preview, and output-row limits.
- Decode in a controlled encoding strategy and fail safely on invalid input.
- Sanitize download names for browser-safe filenames.
- Generate a Content Security Policy that blocks network, plugins, forms, workers, and unapproved scripts or styles.

## Quality gates

Before release, this command must pass:

    npm run check

The automated suite must cover valid conversion, invalid mappings, malformed coordinates, marker auto-detection, sample behavior, decoding, filename handling, generated JavaScript syntax, absent unsafe HTML insertion, and CSP hash integrity.
