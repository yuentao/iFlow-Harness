## Responsibility
Renders a tool diff with aligned rows, hunk headers, per-hunk keep/revert actions, collapsed unchanged gaps and a virtualized render cap.

## Coupled files
Operates on `ToolDiffUi` and `DiffHunkUi` from `shared/messages`. Edited-file hunk actions are supplied via props by its callers.

## Contract
Exports `DiffView(...)` with props including `diff`, optional `hunkActions`, and a `chrome` option (`flat` supported). Internal helpers: `buildRows`, `computeWindows`, `collapseAroundChanges`, `getDiffAlignment`, `getDiffHunks`, `findHunk`.

## Invariants
Alignment results are cached in `diffAlignmentCache` capped at `DIFF_CACHE_LIMIT` entries. Only rows in `[windowStart, renderCap)` render; DOM stays under `MAX_DOM_ROWS`. Hunk editing is enabled only when `hunkActions` are given and both diff texts exist.