## Responsibility
Stores memory-maintenance fact metadata in `memory-maintenance/meta.json`.
## Coupled files
Uses memory fact normalization and file read/write helpers from sibling memory modules.
## Contract
Exports meta paths, fingerprinting, load/save, touch and prune helpers.
## Invariants
Fact keys are SHA-256 of normalized fact text; missing meta fields are defaulted.