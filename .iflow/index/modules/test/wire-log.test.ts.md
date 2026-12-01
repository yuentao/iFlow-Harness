## Responsibility
Tests wire-log redaction, frame formatting and ring-buffer behavior.
## Coupled files
src/panel/wire-log.js
## Contract
Checks credential redaction, no input mutation, NDJSON frames and buffer caps.
## Invariants
Secrets become `«redacted»`; dumps are redacted and oldest-first.