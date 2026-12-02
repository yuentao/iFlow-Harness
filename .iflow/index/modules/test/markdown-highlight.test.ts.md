## Responsibility
Pins `renderCodeBlock` from `webview/src/highlight` and `Markdown` fence rendering: token spans for known languages, escaped output for unknown ones, no HTML injection from fence content or infostring.

## Coupled files
`webview/src/highlight.ts`, `webview/src/components/Markdown.tsx`, `webview/src/store.ts`, `webview/src/styles.css`

## Contract
Imports `renderCodeBlock` and `Markdown`; mocks `useChat` from `webview/src/store`. Asserts `hljs language-<lang>` classes, `hljs-attr`/`hljs-number`/`hljs-string`/`hljs-comment`/`hljs-keyword` spans, and `&lt;`/`&amp;&amp;` escaping. Runs under jsdom with `IS_REACT_ACT_ENVIRONMENT`.

## Invariants
Unknown languages keep the badge class but emit no token spans. Raw `<img onerror>` in fence content or a `"><script>` infostring never reaches the output. Markdown `pre` styling is read from `webview/src/styles.css`.
