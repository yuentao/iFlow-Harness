# test/wire-log.test.ts

## Responsibility
Tests for wire-log redaction, NDJSON frame formatting and the bounded ring buffer.

## Coupled files
Imports `WireRingBuffer`, `redactWireValue` and `wireFrameLine` from `src/panel/wire-log.js`.

## Contract
Covers nested credential keys, value-shaped secrets, wireFrameLine JSON and string fallback, and ring-buffer size caps.

## Invariants
Redaction does not mutate the source object; the placeholder is `«redacted»`; dumps are oldest-first redacted NDJSON.