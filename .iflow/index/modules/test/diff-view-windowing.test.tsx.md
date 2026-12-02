## Responsibility
jsdom tests that `DiffView` keeps DOM row count bounded on whole-file diffs while absolute row indices stay correct.

## Coupled files
`webview/src/components/DiffView`, `webview/src/store`, `webview/src/i18n`

## Contract
Mocks store `useChat` and `t`, renders `DiffView`, and reads `[data-diff-row]` indices plus buttons to toggle collapse.

## Invariants
Folded diffs keep original prefix behavior. Windowed rows preserve true line text and numbering.
