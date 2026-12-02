## Responsibility
UI audit 4.9 — only one indicator may describe a running turn. Pins `pickStreamingNotice` and the rendered `MessageList` DOM.

## Coupled files
`webview/src/components/MessageList` — component under test. `webview/src/store` and `webview/src/i18n` are mocked. `shared/messages` supplies `initialSessionState` and `SessionState`.

## Contract
Asserts countdown rides the streaming pill, not the bottom toast stack. Renders under jsdom via `createRoot`.

## Invariants
Rate-limit message appears exactly once. Streaming pill wins; idle shows the toast stack.
