## Responsibility
共享凭证形状脱敏：将 `sk-` 密钥替换为固定标记。
## Coupled files
`shared/export.ts` 与 `src/panel/wire-log.ts` 复用同一脱敏常量，避免规则漂移。
## Contract
导出 `SECRET_RE`、`REDACTED_MARKER`、`redactSecrets`。
## Invariants
`SECRET_RE` 匹配 `sk-`/`sk-ant-` 且后缀至少 16 字符；替换标记为 `«redacted»`。