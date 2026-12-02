## Responsibility
无 DOM 覆盖残留清单新协议在 store 侧的闭环：requestSuperResidueList、superResidueList、superResidueHandle。

## Coupled files
`webview/src/store.ts`、`shared/messages.ts`

## Contract
注入 acquireVsCodeApi 桩后驱动 useChat.getState()，按 requestId 配对回包，断言发出的消息与最后的 toast。

## Invariants
迟到清单按 requestId 丢弃；confirmToken 一次性，处置后立刻换发新清单；令牌缺失时提示并重新请求，不发注定被拒的处置消息。
