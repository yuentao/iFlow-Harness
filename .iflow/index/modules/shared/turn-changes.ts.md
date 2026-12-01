## Responsibility
汇总单个回合内工具变更，生成可审阅的变更记录。
## Coupled files
`shared/hunks.ts`、`shared/messages.ts`
## Contract
导出 `turnChangeKey`、`turnsWithChanges`、`collectTurnToolBlocks`、`collectTurnChanges`、`isLatestTurn`、`canReviewTurn`。
## Invariants
仅统计含 `diff` 或 `hadDiff` 的工具块；文件身份优先按 location basename 匹配。