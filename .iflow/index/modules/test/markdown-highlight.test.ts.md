# test/markdown-highlight.test.ts

## Responsibility
Pins `renderCodeBlock` output for known, unknown and malformed languages; checks fenced-block CSS rules.

## Coupled files
`webview/src/highlight.ts` (renderCodeBlock), `webview/src/components/Markdown.tsx`, mocked `webview/src/store.ts`.

## Contract
Asserts `hljs language-<lang>` class and token spans for json/ts; unknown languages stay escaped and span-free.

## Invariants
Fence body and infostring must not inject raw HTML. jsdom act environment flag set; `useChat` stubbed.