## Responsibility
Tests `renderCodeBlock` and `Markdown` fenced code rendering for highlighting, escaping, and injection safety.

## Coupled files
`webview/src/highlight.ts`, `webview/src/components/Markdown.tsx`, `webview/src/styles.css`, `webview/src/store`.

## Contract
Known-language fences emit `hljs` spans. Unknown languages stay escaped without spans. Infostrings cannot inject HTML.

## Invariants
Language badge class remains. `.md pre` and `.thought-body .md pre` CSS rules exist. Fence content cannot leak raw HTML.