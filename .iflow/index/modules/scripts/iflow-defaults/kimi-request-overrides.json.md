## Responsibility
Defines request overrides for Kimi K3 models.
## Coupled files
scripts/vendor-cli.mjs copies scripts/iflow-defaults into vendor defaults.
## Contract
Top-level version and requestOverrides array; entries use pattern, set, delete, setIfMissing.
## Invariants
Kimi K3 pattern sets temperature 1, top_p 0.95, deletes thinking, defaults reasoning_effort max.