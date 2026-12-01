## Responsibility
覆盖 QqService 建任务、幂等、限流、并发与 remotePolicy 策略映射。
## Coupled files
依赖共享夹具 `test/qq-service.fixtures.ts`；使用 qqSpawnPolicyFor 与 QqConfig。
## Contract
验证同一 msgId 只建一个任务、滑动窗口限流、maxConcurrentTasks 排队、超长提示拒绝。
## Invariants
重复投递回已受理；超限不建任务；并发上限 1 时第二个任务排队。