## Responsibility
定向回归附件 base64 合法性、自动压缩按会话归属、审批/提问回包按 id 精确路由。
## Coupled files
使用 `src/panel/panel.ts` 的 ChatPanel、`test/vscode-stub.js` 的 setConfigOverrides、`shared/messages.js` 的 SessionUsageUi。
## Contract
断言 `stageFiles` 处理 base64；`maybeAutoCompressOnIdle` 按 sessionId 隔离；回包只路由到匹配 id。
## Invariants
不存在跨请求串台；不同会话的自动压缩不互相阻塞或串台。