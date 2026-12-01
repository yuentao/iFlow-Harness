## Responsibility
提供有界 ACP 协议帧环形缓冲区，并在导出 NDJSON 时递归脱敏凭证字段。

## Coupled files
src/acp/jsonrpc.ts（提供 WireTap 钩子类型）；另引用 shared/ 下脱敏模块。

## Contract
导出 WireRingBuffer、redactWireValue、wireFrameLine 及 WireFrame 接口。

## Invariants
零 vscode 依赖；缓冲区容量有界，导出前必须将 SECRET_KEYS 与 SECRET_RE 匹配值脱敏。