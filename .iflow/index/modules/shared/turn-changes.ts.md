## Responsibility
按 turn 聚合工具 diff，生成 TurnChangeUi 并判断可审查性。
## Coupled files
shared/hunks.ts, shared/messages.ts
## Contract
导出 turnChangeKey、turnsWithChanges、collectTurnChanges、isLatestTurn、canReviewTurn 及 collectTurnToolBlocks。
## Invariants
diffPath 优先匹配 tool location basename；行数按 diffRows 的 +/- 统计。