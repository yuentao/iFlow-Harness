## Responsibility
Tests fenced code block highlighting for known, unknown, and injection-risk languages.

## Coupled files
`webview/src/highlight`, `webview/src/components/Markdown`, `webview/src/styles.css`

## Contract
Asserts hljs token spans and escaped output; checks `.md pre` CSS rules.

## Invariants
Raw fence content and infostring never inject HTML.