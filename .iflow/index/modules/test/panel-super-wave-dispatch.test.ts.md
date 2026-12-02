## Responsibility
覆盖波次依赖调度端到端：`planSuperWaves` 注入 wave 与 runId，pump 按层门控，下游阻塞标记 failed。

## Coupled files
`src/panel/super-agent.js`、`src/acp/client.js`、`src/acp/protocol.js`、`shared/super-agent.js`。

## Contract
WaveFakeClient 的 hold/complete/fail 计划驱动 `spawn`、`get`、`retryWave`、`retryFailed` 并校验投影。

## Invariants
单层主→子架构不变；上游未终态时下游留队列；`dependencyPolicy=continue` 时放行；平铺派发行为不变。