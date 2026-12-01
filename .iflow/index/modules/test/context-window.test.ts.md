## Responsibility
Unit tests for context-window parsing, resolution, cost parsing, and estimation helpers.
## Coupled files
Covers shared context-window exports and cost table logic.
## Contract
Exercises normalizeModelId, parseContextWindowOverrides, resolveContextWindow, and cost helpers.
## Invariants
Overrides win over the curated table; malformed entries are dropped; estimated flags follow source.