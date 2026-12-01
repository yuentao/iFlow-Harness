## Responsibility
把凭据形状的 `sk-` 值替换为固定标记，供导出与线日志共用。
## Coupled files
`shared/export.ts` 与 `src/panel/wire-log.ts` 使用同一脱敏规则。
## Contract
导出 `SECRET_RE`、`REDACTED_MARKER`、`redactSecrets`。
## Invariants
匹配 `sk-`/`sk-ant-` 后至少 16 位；替换为 `«redacted»`；避免两处私有正则漂移。