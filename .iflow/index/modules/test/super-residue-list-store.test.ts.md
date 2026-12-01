## Responsibility
覆盖残留清单新协议在 store 侧的请求、配对、处置和刷新闭环。

## Coupled files
shared/messages, webview/src/store

## Contract
请求带自增 requestId；回包按 requestId 配对入库；处置回传一次性 confirmToken。

## Invariants
迟到旧清单被丢弃；处置后立即换发新清单；令牌缺失时提示并重新请求。