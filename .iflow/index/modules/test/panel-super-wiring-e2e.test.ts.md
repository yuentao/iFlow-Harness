## Responsibility
覆盖 SuperAgentManager 与 SuperAgentHost 的失败、看门狗、残留清理及设置接线。

## Coupled files
依赖 SuperAgentManager、SuperAgentHost、SuperReportBuffer、SuperResidueItem 等符号。

## Contract
用 FailureFakeClient 与内存桩驱动 spawn、重试、卡死判定和残留丢弃。

## Invariants
失败诊断含 kind；自动重试受上限约束；残留丢弃幂等。