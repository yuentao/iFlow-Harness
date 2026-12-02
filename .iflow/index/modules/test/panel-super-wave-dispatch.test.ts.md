## Responsibility
波次依赖调度端到端回归：`planSuperWaves` 注入 wave/runId，pump 按层门控，`retryWave`/`retryFailed` 行为。

## Coupled files
- `src/panel/super-agent.ts`
- `src/acp/client.ts`
- `src/acp/protocol.ts`
- `shared/super-agent.ts`

## Contract
`WaveFakeClient` 提供 hold/complete/fail 计划；断言 `spawn` 透传 `dependsOn`/`batch`、下游 blocked 诊断与重试结果。

## Invariants
单层主→子架构不变，无孙层级；平铺派发行为不变；文件级 `testTimeout` 放宽为 30000。