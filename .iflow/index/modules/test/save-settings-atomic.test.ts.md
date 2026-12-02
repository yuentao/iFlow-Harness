## Responsibility
守卫内置 CLI 非原子 `saveSettings` 写入：验证 bundle 接线到原子 helper 及 helper 行为。

## Coupled files

## Contract
`createRequire` 加载 helper；检查 `function BMi(` 锚点与 helper API（`writeAtomicSync`、`uniqueTmpPath`、`isRetryable`、`RETRY_DELAYS_MS`）。

## Invariants
