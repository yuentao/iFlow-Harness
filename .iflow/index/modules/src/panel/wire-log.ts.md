## Responsibility
ACP wire 帧环形缓冲与导出前凭证脱敏，零 VSCode 依赖。

## Coupled files
`src/acp/jsonrpc.ts`, `shared/redact.ts`

## Contract
导出 `WireRingBuffer`、`redactWireValue`、`wireFrameLine`、`WireFrame`；实现 `WireTap` 钩子。

## Invariants
`SECRET_KEYS` 键值在任意嵌套深度替换为 `REDACTED_MARKER`；字符串再经 `SECRET_RE` 二次脱敏。