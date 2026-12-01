## Responsibility
按轮次收集、分组并统计工具文件变更与可审查状态。

## Coupled files
无已索引耦合文件。

## Contract
导出 `turnChangeKey`、`turnsWithChanges`、`collectTurnToolBlocks`、`collectTurnChanges`、`isLatestTurn`、`canReviewTurn`。

## Invariants
`turnChangeKey` 优先匹配同 basename 的 location 路径；嵌套 `subagent` 含 diff 也计入变更轮次。