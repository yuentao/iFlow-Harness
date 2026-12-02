## Responsibility
主机侧接线端到端回归：失败诊断与自动重试、停滞分级判定、残留汇报动作与子会话设置探测。

## Coupled files
- `src/panel/super-agent.ts`
- `shared/super-agent.ts`

## Contract
`FailureFakeClient`/`TierFakeClient` 模拟 exit/throw/complete；`SuperReportBuffer` 与 `SuperAgentHost` 桩驱动 `judgeStuck`、`handleSuperResidueAction`。

## Invariants
残留丢弃幂等；批量丢弃容忍已消失路径；并发重试上限受控。