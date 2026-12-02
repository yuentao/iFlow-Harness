## Responsibility
`normalizeQqConfig`/`validateQqConfig`/`checkQqStartupGate`/`isWorkspaceCompatible` 与 `QQ_SECRET_KEYS` 的单元测试，锁住默认值、键忽略、数值规整与启动门禁。

## Coupled files
`src/qq/config.js`

## Contract
导入 `QQ_SECRET_KEYS`、`checkQqStartupGate`、`isWorkspaceCompatible`、`normalizeQqConfig`、`validateQqConfig` 及类型 `QqConfig`、`QqConfigIssue`。

## Invariants
`DEFAULTS` 独立抄写一份，实现悄悄改默认值即失败。已移除的 `adapter`/`endpoint`/`bridgePort` 键被忽略且不产生 warning。