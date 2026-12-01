## Responsibility
在固定容量环形缓冲区捕获 ACP wire 帧，并在导出时脱敏凭据。

## Coupled files
依赖 acp/jsonrpc 与 shared/redact（摘录导入）。

## Contract
导出 WireFrame、redactWireValue、wireFrameLine 与 WireRingBuffer；生成 NDJSON 行并导出脱敏文本。

## Invariants
敏感键递归替换为 «redacted»；字符串匹配 SECRET_RE；缓冲区有上限；无 VSCode 依赖。