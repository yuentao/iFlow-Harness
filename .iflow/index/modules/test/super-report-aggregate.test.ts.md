## Responsibility
验证 buildSuperReportPrompt 的 wave 分组、头部 counts/usage 摘要与失败简述。

## Coupled files
shared/super-agent.js

## Contract
按 wave 聚合汇报；头部输出 counts 与 usage；每条汇报简述 lastError.kind。

## Invariants
pendingCount 三支结尾语义保持不变；QQ 回执依赖“还有人在跑时不做最终汇报”。