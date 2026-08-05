# IPKT to TXT Converter

IPKT to TXT Converter is a dependency-free, offline browser tool for converting survey-point data from an <code>.ipkt</code> file into a simple TXT format:

    POINT_NAME X Y [Z]

The generated <code>ipkt_to_txt.html</code> can be opened directly in a modern browser. Files remain on the local device and are never sent to a server.

## Features

- Strictly imports one local <code>.ipkt</code> file up to 10 MB.
- Decodes UTF-8, Windows-1251, or automatically tries UTF-8 before Windows-1251.
- Maps point name, X, Y, and Z from zero-based pipe-separated column indexes.
- Auto-detects the common <code>YXZ</code> marker layout and provides a tap-to-assign sample row.
- Validates mappings, coordinates, line sizes, and output limits before export.
- Normalizes point-name whitespace to hyphens and preserves coordinate precision.
- Safely omits an empty Z field.
- Supports keyboard-accessible selection, drag and drop, progress states, cancel requests, and a light/dark theme.
- Builds a portable standalone HTML artifact with no runtime dependencies.

## Security and privacy

All parsing and exporting is performed locally by the browser. The application has no network requests, analytics, remote scripts, backend, or third-party dependencies.

Imported data is never rendered as HTML. File content, point names, column values, and status values are added through DOM text nodes. The generated artifact includes a restrictive Content Security Policy with hashes for its generated script and styles.

The app rejects files over 10 MB, invalid mappings, non-finite or malformed decimal coordinates, very long input lines, and more than 100,000 output rows. These limits reduce memory and responsiveness risks on mobile devices.

## Input and mapping

IPKT data rows are pipe-separated. The default mapping matches a common layout:

| Field | Default column |
|---|---:|
| Point name | 6 |
| X coordinate | 8 |
| Y coordinate | 9 |
| Z coordinate | 10 |

For files containing a marker such as <code>YXZ</code>, Auto-detect maps the point column immediately before the marker and the coordinate columns immediately after it. Always confirm the result using the visible sample row.

Example input:

    000001| | | | | | 2970CV 2069 |YXZ|3508253.31900|5709675.01100|209.22400|

Example output:

    2970CV-2069 3508253.31900 5709675.01100 209.22400

## Project layout

    src/
      template.html  Accessible HTML source template
      styles.css     Responsive styles and focus states
      core.js        Parsing, decoding, validation, detection, and formatting logic
      app.js         Browser UI and local-file lifecycle
    scripts/
      build.mjs      Generates the standalone HTML artifact
    tests/
      core.test.mjs  Unit tests for the converter logic
      build.test.mjs Build, syntax, unsafe-sink, and CSP validation
    ipkt_to_txt.html Generated standalone application

Edit files under <code>src/</code>. Do not edit the generated <code>ipkt_to_txt.html</code> directly.

## Development

Node.js 20 or later is needed only for development and verification. No package installation is required.

    npm run build
    npm test
    npm run check

The <code>check</code> command rebuilds the standalone artifact and runs the complete test suite.

## Verification

Tests cover mapping validation, strict coordinate parsing, point normalization, comments and missing-Z handling, malformed-row rejection, YXZ auto-detection, decoding, safe filenames, generated JavaScript syntax, unsafe HTML sink absence, and CSP hash integrity.

The converter is also checked against the project’s local <code>2970_R.ipkt</code> and <code>2970_R.txt</code> sample pair when those ignored fixtures are available.

## License

MIT.
