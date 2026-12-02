## Responsibility
流式工具调用修复配置模板。控制解析失败时丢弃/修复截断 JSON 的行为。

## Coupled files
- `scripts/vendor-cli.mjs`

## Contract
JSON 字段：`enabled`、`modelPatterns`、`onParseError`、`repairTruncatedJson`、`dropEmptyArgs`、`logDropped`。

## Invariants
- 实际生效副本由 `scripts/vendor-cli.mjs` 同步到 vendor 默认目录。