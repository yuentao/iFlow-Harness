## Responsibility
建任务、msgId 幂等、滑动窗口限流、超长提示词拒绝、并发排队与 remotePolicy 到 spawn 策略的映射用例。

## Coupled files
`test/qq-service.fixtures.ts`
`src/qq/service.ts`
`src/qq/config.ts`

## Contract
导入 `makeService`、`inbound`、`waitFor`、`QqConfig`、`qqSpawnPolicyFor`。

## Invariants
仅断言。同一 msgId 只建一个任务并回「不会重复执行」。maxConcurrentTasks=1 时第二个任务排队。