## Responsibility
校验 super-agent 的 spawn 策略、权限决策与合并子代理工具禁用策略。

## Coupled files
- `src/panel/super-agent.ts`

## Contract
导入 resolveSpawnPolicy、resolvePermissionResponse、toSuperPermissionRequest、superMergeChildPolicy 等并断言返回值。

## Invariants
FakeClient 的 prompt 永不 settle，仅让子会话进入 running 以触达策略回调。