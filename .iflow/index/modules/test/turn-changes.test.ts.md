## Responsibility
`shared/turn-changes.js` 的纯函数单测：`collectTurnChanges`、`collectTurnToolBlocks`、`canReviewTurn`、`isLatestTurn`、`turnsWithChanges`。

## Coupled files
- `shared/turn-changes.ts`
- `shared/messages.ts`

## Contract
构造 `ToolBlock` 序列，断言嵌套 subagent 记录顺序、下一顶层 user 截止、链式 diff 合并与去向路径拆分。

## Invariants
同文件链式编辑聚合为一条记录并保留 `canUndo`；同名 basename 依赖 `locations` 区分；`reverted`/`partiallyReverted`/`status` 原样透传。