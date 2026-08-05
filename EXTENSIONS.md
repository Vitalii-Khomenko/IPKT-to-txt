# Future Improvements

The current application deliberately remains offline and dependency-free. Future work should preserve that privacy and security model.

## High priority

### End-to-end browser testing

- Add browser tests for file selection, drag and drop, tap-to-assign mapping, cancellation, settings persistence, and download initiation.
- Run the tests in current Chromium, Firefox, and Safari-equivalent environments.

### Large-file architecture

- Add a bounded streaming parser before increasing the 10 MB limit.
- Measure memory use and responsiveness on target mobile devices.
- Introduce a worker only with a reviewed CSP change and a tested cancellation protocol.

### Data-quality reporting

- Show a per-file summary of skipped-row reasons and line numbers without echoing sensitive survey data.
- Add optional X/Y/Z range checks and configurable decimal conventions.
- Make the mapping confidence from auto-detection visible to the user.

## Medium priority

### Workflow improvements

- Add a validated mapping preset manager with import and export.
- Allow saving a safe download-name template.
- Support multiple local files sequentially with explicit user confirmation and bounded total memory.

### Output formats

- Add CSV and GeoJSON export only after defining coordinate-system metadata and spreadsheet-safety requirements.
- Add configurable column order while keeping strict validation and safe filename handling.

## Requires a new security review

Cloud storage, telemetry, analytics, online conversion, executable user-defined rules, and arbitrary regular expressions are out of scope. Each would change the trust boundary and requires explicit consent, authentication design, data-retention rules, threat modeling, and a new security audit.
