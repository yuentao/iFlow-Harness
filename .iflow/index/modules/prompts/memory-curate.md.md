## Responsibility
Defines a memory-curation prompt for finding semantically duplicated memory facts and proposing merges.
## Coupled files
No coupled files confirmed from the provided outline.
## Contract
Requires one JSON object with key merges; each merge carries keep, absorb, merged, and reason.
## Invariants
Keep and absorb are verbatim; absorb has at least one item and excludes keep; merged is compressed.