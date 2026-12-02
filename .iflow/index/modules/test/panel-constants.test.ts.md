## Responsibility
对账 shared 超时/上限常量与 `package.json` 声明值，并验证 `swallow` 记日志且不抛错。

## Coupled files
`shared/panel-constants.ts`, `shared/super-agent.ts`, `shared/swallow.ts`, `package.json`

## Contract
断言 `APPROVAL_TIMEOUT_MS` 为 300000；`maxConcurrent` default/min/max 与 super-agent 常量一致。

## Invariants
常量收敛不改变原值；swallow 收到错误必写日志。
