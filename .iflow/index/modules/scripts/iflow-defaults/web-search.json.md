## Responsibility
联网搜索配置模板。声明可用搜索引擎、结果条数与超时。

## Coupled files
- `scripts/vendor-cli.mjs`

## Contract
JSON 字段：`engines`、`num`（15）、`timeoutMs`（15000）、`bingHosts`。

## Invariants
- 实际生效副本由 `scripts/vendor-cli.mjs` 同步到 vendor 默认目录。