## Responsibility
每轮结束后的内联改动摘要：文件数、行数、逐文件行与回滚入口。

## Coupled files
`shared/messages`、`shared/turn-changes`、`webview/src/store` 提供消息、回滚判断与状态。

## Contract
导出 memo 化的 `TurnChanges`；按 `sessionId`/`userBlockId` 请求 turn-change 记录。

## Invariants
原子 selector 避免整 session 重渲染；`isLatestTurn` 与 `canReviewTurn` 控制回滚可用性。