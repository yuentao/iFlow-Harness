## Responsibility
Parses super-task message text into inline and block structures for preview rendering.

## Coupled files
`webview/src/components/super-task-text.ts`

## Contract
Exports `splitSuperTaskInlines(text): SuperTaskInline[]`, `parseSuperTaskText(text): SuperTaskBlock[]`, `previewSuperTaskBlocks(...)`, and the `SuperTaskInline`, `SuperTaskBlock`, `SuperTaskPreview` types.

## Invariants
Sticky regexes detect URLs, backticks, code paths, calls and bold. Fenced code blocks and headings are matched per line before inline splitting.
