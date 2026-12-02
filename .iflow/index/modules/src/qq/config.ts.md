## Responsibility
负责 QQ 远程通道 `iflow.qq.*` 配置的归一化、校验、工作区兼容性判定与启动门控检查。

## Coupled files
依赖 `shared/qq-task.ts`；配合 `src/qq/settings-host.ts`、`src/qq/qqbot/adapter.ts`、`src/qq/qqbot/ws-transport.ts`。

## Contract
导出 `normalizeQqConfig`、`validateQqConfig`、`isWorkspaceCompatible`、`checkQqStartupGate` 与 `QQ_SECRET_KEYS`。

## Invariants
非法值收敛至默认值并记入 `warnings`；`validateQqConfig` 只报错不修正；不打印日志与密钥值。