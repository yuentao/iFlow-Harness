## Responsibility
覆盖波次依赖调度的端到端回归。

## Coupled files
依赖 SuperAgentManager、AcpClient、SuperReport、SuperSessionUi 等符号。

## Contract
用 WaveFakeClient 模拟 hold/complete/fail，按 plan 注入 wave/runId。

## Invariants
上游未终态下游留队列；上游失败下游 blocked；单层主→子架构不变。