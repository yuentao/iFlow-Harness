# shared/redact.ts

## Responsibility
提供凭证类密钥文本的统一脱敏正则与替换函数，避免各导出与日志路径出现正则漂移。

## Coupled files
shared/export.ts（对话导出脱敏）；src/panel/wire-log.ts（ACP 通信日志脱敏）。

## Contract
导出 SECRET_RE、REDACTED_MARKER（"«redacted»"）与 redactSecrets(text)。

## Invariants
SECRET_RE 匹配 sk- 或 sk-ant- 前缀且后续不少于 16 个字母数字下划线连字符的令牌并替换为固定标记。