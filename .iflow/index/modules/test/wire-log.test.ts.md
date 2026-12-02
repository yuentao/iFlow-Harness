## Responsibility
Tests for wire-log redaction, frame formatting and ring-buffer dump ordering.

## Coupled files
`src/panel/wire-log.ts`

## Contract
Covers `redactWireValue` (credential keys at any depth, value-shaped secrets, no in-place mutation), `wireFrameLine` (parsed and unparseable payloads), `WireRingBuffer` (size cap, line cap, oldest-first NDJSON, clear).

## Invariants
Credential keys render as `«redacted»`. Plain numbers/strings/arrays untouched. Dump is oldest-first.