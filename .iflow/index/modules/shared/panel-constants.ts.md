## Responsibility
集中定义面板与 Super Agent host 共用的超时和上限常量。
## Coupled files
未在摘要中确认具体耦合文件。
## Contract
导出 `APPROVAL_TIMEOUT_MS`、`INTERNAL_PROMPT_TIMEOUT_MS`、`MEMORY_EXTRACT_TIMEOUT_MS`、`SUPER_HEARTBEAT_MS` 等常量。
## Invariants
审批 5 分钟；内部提示 180 秒、空闲 90 秒；记忆提取 90 秒；知识提示 180 秒/90 秒；归档节流 800 毫秒。