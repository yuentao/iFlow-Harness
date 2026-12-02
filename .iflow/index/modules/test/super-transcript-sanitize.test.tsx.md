## Responsibility
回归测试 `sanitizeTranscriptBlocks` 的修补/丢弃语义，以及 store 入站 + App 打开「查看实时进度」不再白屏。

## Coupled files
`shared/messages.ts`, `webview/src/App.tsx`, `webview/src/store.ts`, `webview/src/components/ErrorBoundary.tsx`

## Contract
jsdom 环境。导入 `sanitizeTranscriptBlocks`、`App`、`useChat`、`ErrorBoundary`；mock webview i18n。

## Invariants
合法块原样返回且 identity 稳定。缺 text 的 text/user/thought 块补空串。缺 entries/items 的 plan/subagent/injected 块补空数组。