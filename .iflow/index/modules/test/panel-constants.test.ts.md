## Responsibility
对账 shared 常量与 package.json 声明，并验证 swallow 的错误日志行为。

## Coupled files
`shared/panel-constants.ts`、`shared/super-agent.ts`、`shared/swallow.ts`、`package.json`

## Contract
读取 `iflow.superAgent.maxConcurrent` schema，断言 default、minimum、maximum 与 shared 常量一致；检查审批超时等常量原值。

## Invariants
`APPROVAL_TIMEOUT_MS` 为 300000；集中后的超时常量不改变行为；swallow 收到错误时写 tag 与真实 message 且不抛出。