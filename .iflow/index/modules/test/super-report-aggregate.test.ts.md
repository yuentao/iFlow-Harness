## Responsibility
覆盖 `buildSuperReportPrompt` 的聚合增强：按 wave 分组、头部 counts/usage 摘要、`lastError.kind` 简述。

## Coupled files
`shared/super-agent.ts`。

## Contract
`buildSuperReportPrompt(entries, { pendingCount, finalOverride })` 返回汇报文案；`pendingCount` 三支结尾语义保持不变。

## Invariants
还有子会话在跑时不做最终汇报，QQ 回执依赖这一约定。