## Responsibility
Computes and replays diff hunks for UI display.

## Coupled files
Imports `DiffHunkUi` from the message types module.

## Contract
Exports `HUNK_MAX`, `DiffOp`, `diffRows`, `computeHunks`, and `replayHunks`.

## Invariants
`HUNK_MAX` is 200; changed runs merge when gap is at most 3 lines.