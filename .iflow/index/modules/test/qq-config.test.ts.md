## Responsibility
覆盖 `src/qq/config.js` 的配置归一化、校验与启动门禁，锁定默认值与白名单行为。

## Coupled files
`src/qq/config.js`、`node:path`、`vitest`。

## Contract
断言 `normalizeQqConfig` 返回 `{ config, warnings }`；`validateQqConfig` 与 `checkQqStartupGate` 返回 issue 列表；检查 `QQ_SECRET_KEYS`。

## Invariants
空对象回退 `DEFAULTS`；已移除键被忽略；数值取整/截断；工作区需在允许根内；启用需白名单。