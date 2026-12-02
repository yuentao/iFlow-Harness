## Responsibility
验证 buildSuperReportPrompt 的聚合增强：按 wave 分组、头部 counts/usage 摘要、每条汇报的 lastError.kind 简述。

## Coupled files
`shared/super-agent.ts`

## Contract
构造 SuperSessionUi 与 SuperReport 数组调用 buildSuperReportPrompt，覆盖 pendingCount 为 0、2、1 及 finalOverride 分支。

## Invariants
pendingCount 三支结尾语义保持不变；还有子会话在跑时不做最终汇报，QQ 回执依赖该约定。
