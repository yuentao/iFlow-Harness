## Responsibility
Formats and normalizes archived memory markdown.
## Coupled files
No repo-relative imports confirmed in excerpt.
## Contract
Exports ARCHIVED_MARKER, FENCE_LINE, FenceState, createFenceState, advanceFence, normalizeFact, appendArchivedSection.
## Invariants
Archived marker is ## Archived Memories; fence tracking ignores bullets inside code fences.