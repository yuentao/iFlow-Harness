## Responsibility
Defines streamed tool-call repair behavior.
## Coupled files
scripts/vendor-cli.mjs copies scripts/iflow-defaults into vendor defaults.
## Contract
Top-level version, enabled, modelPatterns, onParseError, repairTruncatedJson, dropEmptyArgs, logDropped.
## Invariants
Repair is enabled; parse errors drop; truncated JSON is repaired; dropped calls are logged.