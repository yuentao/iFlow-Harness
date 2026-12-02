## Responsibility
输出 token 上限配置模板。定义默认上限及按模型名正则匹配的覆盖规则。

## Coupled files
- `scripts/vendor-cli.mjs`

## Contract
JSON 字段：`version`、`mode`（`floor`）、`defaultLimit`（65536）、`modelLimits`（`pattern` + `limit` 数组）。

## Invariants
- 实际生效副本由 `scripts/vendor-cli.mjs` 同步到 vendor 默认目录。