## Responsibility
Markdown fenced-code rendering with highlight.js `common` subset and HTML escaping.

## Coupled files
`webview/src/highlight.ts`

## Contract
Exports `escapeHtml(s): string` and `renderCodeBlock(text, lang): string | false` as a marked `renderer.code` implementation.

## Invariants
Unknown languages render escaped with the `language-xxx` class. Returns `false` only on a highlighter throw so marked falls back. Token colors come from `--syn-*` CSS variables, no hljs theme CSS.
