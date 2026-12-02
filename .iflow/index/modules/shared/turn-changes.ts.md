## Responsibility
在会话块序列上按轮次聚合同一物理文件的 diff，导出 `turnsWithChanges`、`collectTurnToolBlocks`、`collectTurnChanges` 等。

## Coupled files
`shared/hunks.ts`
`shared/messages.ts`

## Contract
`turnChangeKey(block)` 在 wire diff 只有 basename 时优先用 basename 匹配的 tool location。

## Invariants
`collectTurnChanges` 用 `diffRows` 计算 additions/deletions。`hasRecordedDiff` 递归遍历 subagent entries。
