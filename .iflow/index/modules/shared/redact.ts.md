## Responsibility
共享凭证形态值脱敏，替换 `sk-` 密钥为固定标记。
## Coupled files
`shared/export.ts` 与 `src/panel/wire-log.ts` 使用同一常量。
## Contract
导出 `SECRET_RE`、`REDACTED_MARKER`、`redactSecrets`。
## Invariants
`redactSecrets` 用 `REDACTED_MARKER` 替换 `SECRET_RE` 匹配项。