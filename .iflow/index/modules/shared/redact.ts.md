## Responsibility
Single shared redaction of credential-shaped `sk-` values for transcript export and ACP wire logs.

## Coupled files
File comment names shared/export.ts and src/panel/wire-log.ts as the consumers.

## Contract
Exports SECRET_RE, REDACTED_MARKER («redacted») and redactSecrets(text) => string.

## Invariants
One shared regex prevents drift between the export and wire-log redaction paths.