## Responsibility
覆盖 QQ 安全修复回归：unbind 权限边界、确认码一次性、身份未知拒绝特权与审批码。
## Coupled files
`test/qq-service.fixtures.ts`、`src/qq/service.ts`、`src/qq/store.ts`、`src/qq/adapter/types.ts`、`src/panel/super-agent.ts`、`shared/qq-task.ts`
## Contract
使用 `makeService`、`QqService` 注入管理员与 host，断言 `unbindCount`、`delivered` 与 `SuperPermissionDecision`。
## Invariants
白名单非绑定者不能解绑；确认码只生效一次；身份未知时拒绝特权操作。