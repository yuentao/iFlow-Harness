## Responsibility
验证顶栏忙碌 chip 语义：等待子会话期间顶栏不再显示重复忙碌信号，但 `superWaiting` 仍禁用顶栏「新会话」。

## Coupled files
`webview/src/App.tsx`, `shared/messages.ts`

## Contract
jsdom 环境。mock `webview/src/store`（`useChat`、`send`、`getState`）与 i18n；渲染 `App` 并断言按钮状态。

## Invariants
`superWaiting` 为 true 时顶栏「新会话」按钮必须禁用。等待期新建会话会让排队汇报落到已被替换的会话。