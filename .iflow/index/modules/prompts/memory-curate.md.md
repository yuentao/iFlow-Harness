## Responsibility
Defines memory curation prompt for proposing semantic duplicate merges.
## Coupled files
Loaded by prompts/index.ts.
## Contract
Outputs JSON with one merges key; each item has keep, absorb, merged, reason.
## Invariants
keep and absorb copied verbatim; absorb nonempty and excludes keep; no invented facts.