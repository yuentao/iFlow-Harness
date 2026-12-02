## Responsibility
单元测试：以假端口验证 `createQqServiceHost` 的派发、结算超时、合并、投递、丢弃与解绑路径。

## Coupled files
`src/qq/panel-host.ts`, `src/qq/service.ts`, `src/qq/pending-users.ts`, `src/panel/super-agent.ts`, `shared/qq-task.ts`

## Contract
导出无；引用 `QQ_DEFAULT_SETTLE_TIMEOUT_MS`、`QQ_MISSING_SUMMARY_TEXT`、`QqSettleTimeoutError`、`shortTaskId`、`QqServiceDeliverInput`、`QqServiceDispatchInput`。

## Invariants
假端口只记录调用，不触磁盘或进程。派发透传 onPermission 决策。结算超时与缺失摘要回退文本可断言。
