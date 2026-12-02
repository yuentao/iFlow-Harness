## Responsibility
安全修复回归用例：unbind 权限边界、独立管理员二次确认与一次性确认码、绑定者身份未知时拒绝特权操作、审批码与并行审批。

## Coupled files
`test/qq-service.fixtures.ts`
`src/qq/service.ts`
`src/qq/adapter/types.ts`
`src/qq/store.ts`
`src/panel/super-agent.ts`
`shared/qq-task.ts`

## Contract
导入 `makeService`、`inbound`、`waitFor`、`lastTask`、`APPROVAL_CODE_PATTERN`；直接构造 `QqService`；引用 `QqTaskStore`、`SuperPermissionDecision`、`isTerminalStatus`、`shortTaskId`。

## Invariants
仅断言。白名单非绑定者无法解绑且 host 不被调用。确认码第二次回复不重复解绑。