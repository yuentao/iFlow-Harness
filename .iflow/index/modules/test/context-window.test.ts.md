## Responsibility
Tests `shared/context-window.js`: model id normalization, override parsing, curated-table resolution, cost resolution and estimation.

## Coupled files
`shared/context-window.js`

## Contract
Covers `normalizeModelId`, `parseContextWindowOverrides`, `resolveContextWindow`, `resolveContextWindowWithSource`, `resolveCost`, `estimateCost` and `DEFAULT_CONTEXT_WINDOW`.

## Invariants
Overrides win over the curated table. Malformed or non-positive override entries are dropped without breaking the rest.
