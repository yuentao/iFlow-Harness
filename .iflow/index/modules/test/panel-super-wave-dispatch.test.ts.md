## Responsibility
波次依赖调度端到端回归：dispatch 注入 wave/runId，pump 按 wave 分层门控，下游在上游未终态时留队列，上游失败时标 blocked。

## Coupled files
- src/panel/super-agent.ts
- src/acp/client.ts
- src/acp/protocol.ts
- shared/super-agent.ts

## Contract
假客户端 plan 取 hold/complete/fail；用 tick 与 poll 轮询；断言 retryWave 与 retryFailed 的重试结果。

## Invariants
单层主→子架构不变；平铺派发行为不变；dependencyPolicy=continue 时放行下游。
