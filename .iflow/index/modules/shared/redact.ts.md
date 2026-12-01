## Responsibility
Redacts credential-shaped sk- values in shared text.
## Coupled files
shared/export.ts, src/panel/wire-log.ts
## Contract
Exports SECRET_RE, REDACTED_MARKER, and redactSecrets.
## Invariants
Replacement uses a fixed marker; regex targets sk- and sk-ant- prefixed tokens.