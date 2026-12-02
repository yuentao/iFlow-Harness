## Responsibility
Renders tool diffs with hunks, collapsed context, windowed rows, and keep/revert actions.

## Coupled files
No import edges listed in outline; local `diffAlignmentCache` maps content keys.

## Contract
Exports `DiffView`; internal helpers include `getDiffAlignment`, `getDiffHunks`, `buildRows`, `computeWindows`.

## Invariants
Initial render 800 rows, step 800, max DOM 1200, context 3, cache limit 16.