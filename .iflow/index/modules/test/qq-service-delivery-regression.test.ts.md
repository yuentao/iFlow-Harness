## Responsibility
覆盖 QQ 回包可靠性回归：运行中刷新、终态结果唯一送达、重试与幂等锚点。
## Coupled files
`test/qq-service.fixtures.ts`、`src/qq/service.ts`、`shared/qq-task.ts`
## Contract
使用 `makeService`、`seedTask`、`fingerprintChunks` 构造场景并断言 `delivered` 与任务状态。
## Invariants
运行中刷新不写中间 result；终态结果只送达一次；重试延迟可配置。