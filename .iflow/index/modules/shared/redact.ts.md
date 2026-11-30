## Responsibility
Redacts credential-shaped `sk-` values from text with a fixed marker.
## Coupled files
Used by `shared/export.ts` and `src/panel/wire-log.ts` per the provided outline.
## Contract
Exports `SECRET_RE`, `REDACTED_MARKER`, and `redactSecrets`.
## Invariants
`SECRET_RE` matches `sk-` or `sk-ant-` tokens with 16+ trailing chars; replacements use `«redacted»`.