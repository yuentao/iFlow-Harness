## Responsibility
`/init` 索引进度卡片；把进行中、跳过、完成、失败收进同一张卡。
## Coupled files
- webview/src/components/MessageList.tsx
## Contract
导出 `InitIndexProgress`、`useInitIndexProgress`、`InitIndexCard`；卡片可接收可选 `progress`。
## Invariants
同一类型支持多个订阅者；会话切换时按 sessionId 重置进度。