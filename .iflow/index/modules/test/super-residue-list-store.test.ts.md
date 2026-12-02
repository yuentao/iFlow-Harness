## Responsibility
覆盖残留清单新协议（`requestSuperResidueList` ↔ `superResidueList` ↔ `superResidueHandle`）的 store 侧闭环，无 DOM。

## Coupled files
`webview/src/store.ts`、`shared/messages.ts`。

## Contract
请求带自增 requestId，回包只在 requestId 配对时入库；批量处置原样回传一次性 confirmToken 并立刻换发新清单；令牌缺失时提示并重新请求。

## Invariants
迟到的旧清单被丢弃。绝不发送注定被宿主拒绝的处置消息。确认框回答且看板请求过清单时刷新一次。