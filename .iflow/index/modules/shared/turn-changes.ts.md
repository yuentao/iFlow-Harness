## Responsibility
按用户轮次归组工具 diff，统计增删行并判定最新轮次与可评审性。

## Coupled files
`./hunks.js` 提供 `diffRows`；`./messages.js` 提供 `Block`、`SessionState`、`ToolBlock`、`TurnChangeUi` 类型。

## Contract
导出 `turnChangeKey`、`turnsWithChanges`、`collectTurnToolBlocks`、`collectTurnChanges`、`isLatestTurn`、`canReviewTurn`。

## Invariants
文件身份优先取 basename 匹配的 tool location，其次任意 location，最后原始 diff path。`hadDiff` 与嵌套 subagent 条目也算有变更。行数按 DiffView 的 +/- 口径。
