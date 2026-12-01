## Responsibility
把会话块（Block）渲染为 Markdown 导出文本。

## Coupled files
shared/messages.ts、shared/redact.ts。

## Contract
导出 unifiedFromOldNew；redactSecrets 由 shared/redact.ts 重导出。

## Invariants
输出统一经 redactSecrets 脱敏；工具输出超 4000 字符截断；围栏长度取最长反引号加一。