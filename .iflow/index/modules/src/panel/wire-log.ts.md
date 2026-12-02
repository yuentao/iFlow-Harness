## Responsibility
Maintains a capped ACP wire-frame ring buffer and redacts secrets on export.

## Coupled files
Uses ACP `WireTap` types and shared redaction markers.

## Contract
Exports `WireRingBuffer`, `wireFrameLine`, and `redactWireValue`.

## Invariants
No VS Code dependency; credential keys and secret patterns are redacted.