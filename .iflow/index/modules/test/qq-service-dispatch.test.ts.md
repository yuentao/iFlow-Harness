## Responsibility
覆盖 QQ 建任务、幂等、限流、提示词长度校验与并发调度。
## Coupled files
`test/qq-service.fixtures.ts`、`src/qq/config.ts`、`src/qq/service.ts`
## Contract
使用 `makeService`、`inbound` 断言任务数、受理回包、限流提示与 `qqSpawnPolicyFor` 映射。
## Invariants
同一 `msgId` 只建一个任务；并发上限为 1 时后续任务排队；超长提示词拒绝。