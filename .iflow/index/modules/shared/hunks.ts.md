## Responsibility
Pure line-level diff, hunk grouping, and per-hunk replay for structured tool diffs.

## Coupled files
Uses `messages` types (`DiffHunkUi`).

## Contract
Exports `HUNK_MAX`, `DiffOp`, `diffRows`, `computeHunks`, `replayHunks`.

## Invariants
No fuzzy patching; replay walks `oldText`. Over 200 hunks degrade to whole-file handling.