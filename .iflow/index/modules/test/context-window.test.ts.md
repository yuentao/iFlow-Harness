## Responsibility
Tests shared context-window model normalization, override parsing, window/cost resolution, and cost estimation.

## Coupled files
`shared/context-window.js`, `vitest`.

## Contract
Covers `normalizeModelId`, `parseContextWindowOverrides`, window/cost resolvers, source variants, and `estimateCost`.

## Invariants
Provider prefixes/case stripped; overrides floor to integers; malformed entries dropped; curated hits not marked estimated.