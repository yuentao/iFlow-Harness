## Responsibility
Pure URL normalization helpers shared by host URL builders and preset matching.
## Coupled files
No coupled files confirmed from excerpts.
## Contract
Exports normalizeBaseUrl, ensureHttpScheme, withPathSuffix.
## Invariants
Trim and strip trailing slashes; scheme-less input defaults to https; suffix append is idempotent.