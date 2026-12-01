## Responsibility
覆盖 QqService unbind 权限边界、确认码一次性与身份未知拒绝特权操作。
## Coupled files
依赖共享夹具 `test/qq-service.fixtures.ts`；使用 QqService、QqTaskStore 与 SuperPermissionDecision。
## Contract
验证非绑定者/非管理员不能解绑、管理员可发起二次确认、确认码错误不解绑。
## Invariants
确认码一次性；凭据不可读时拒绝特权操作；host 不被调用。