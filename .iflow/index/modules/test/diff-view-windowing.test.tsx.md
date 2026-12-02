## Responsibility
Regression tests for DiffView sliding-window rows on whole-file/minified diffs while absolute row indices stay correct.

## Coupled files
`webview/src/components/DiffView`, `webview/src/store`, `webview/src/i18n`, React, React DOM client, `vitest`.

## Contract
Asserts bounded rendered `[data-diff-row]` count, accurate dataset row indices, and unchanged folded-diff prefix behavior.

## Invariants
Window bounds DOM rows; absolute row indices and text/numbering remain correct; fold behavior untouched.