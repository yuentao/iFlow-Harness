## Responsibility
Computes line-level LCS diff rows, hunk groups, and per-hunk replay for structured tool diffs.

## Coupled files
None confirmed from excerpt.

## Contract
Exports `HUNK_MAX`, `DiffOp`, `diffRows`, `computeHunks`, `replayHunks`; imports `./messages.js`.

## Invariants
Shared by webview and Extension Host; no fuzzy patching; >200 hunks degrades to whole-file revert.