## Responsibility
凭据形态子串的统一脱敏常量与函数，供 transcript 导出与 ACP 线日志共用。

## Coupled files
`shared/redact.ts`
`shared/export.ts`
`src/panel/wire-log.ts`

## Contract
导出 `SECRET_RE`（匹配 `sk-`/`sk-ant-` 键）、`REDACTED_MARKER`（`«redacted»`）、`redactSecrets(text)`。

## Invariants
本常量是唯一真值，禁止在调用点复制私有正则，以免修一处漏一处。