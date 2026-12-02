## Responsibility
单元测试 `shared/memory-curate.js` 的事实解析、去重规划、计划应用、令牌估算与调度判定。

## Coupled files
`shared/memory-curate.js`

## Contract
覆盖 `parseManagedFacts`、`factFingerprint`、`normalizeFactText`、`planCuration`、`applyCurationPlan`、`estimateMarkdownTokens`、`shouldRunCuration`、`computeNextPlanAt`。

## Invariants
fixture 含围栏块、`@path` 导入与前后其它 `## ` 区块。归一化对大小写、空白、标点保持一致。