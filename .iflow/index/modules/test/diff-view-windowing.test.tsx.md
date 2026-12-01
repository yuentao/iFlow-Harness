## Responsibility
DOM tests for DiffView sliding-window row bounding on large folded diffs.
## Coupled files
Uses DiffView, React test renderer, and mocked store/i18n.
## Contract
Renders 1200/1500-line diffs and clicks expand controls to inspect data-diff-row indices.
## Invariants
DOM row count stays bounded; absolute row indices and numbering remain correct; folded diffs keep prefix behavior.