## Responsibility
维护 ACP wire-log 环形缓冲，并在导出前递归脱敏凭证。

## Coupled files
未从摘录确认精确耦合路径。

## Contract
导出 WireFrame、redactWireValue、wireFrameLine、WireRingBuffer。

## Invariants
零 VSCode 依赖；缓冲有上限；密钥键与字符串秘密替换为 REDACTED_MARKER。