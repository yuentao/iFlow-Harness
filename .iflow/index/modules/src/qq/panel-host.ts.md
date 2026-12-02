## Responsibility
通过 `QqHostPorts` 注入面板能力并实现 `QqServiceHost`，编排 QQ 任务的派发、等待与结果汇总。

## Coupled files
直接依赖 `shared/qq-task.ts`、`src/qq/pending-users.ts`，并通过 `QqHostPorts` 对接 `QqServiceHost` 契约。

## Contract
导出 `createQqServiceHost`、`stopReasonForSuperStatus`、`QqSettleTimeoutError` 及 `QqHostPorts` 等端口接口。

## Invariants
不导入 `vscode`、不直接启进程或读盘；缺省摘要返回 `QQ_MISSING_SUMMARY_TEXT`；等待超时直接抛错不伪造成功。