## Responsibility
Redacts credential-shaped `sk-` values with a fixed marker for transcript and wire-log output.

## Coupled files
Used by `shared/export.ts` and `src/panel/wire-log.ts` per the module comment.

## Contract
Exports `SECRET_RE`, `REDACTED_MARKER`, and `redactSecrets(text)`.

## Invariants
One shared regex prevents drift between transcript export and ACP wire-log redaction.