## Responsibility
共享面板与 Super Agent 的超时、节流和上限常量；零 VSCode 依赖。
## Coupled files
输入未列出 import 目标；未确认其他耦合文件。
## Contract
导出 `APPROVAL_TIMEOUT_MS`、`INTERNAL_PROMPT_TIMEOUT_MS`、`KNOWLEDGE_PROMPT_TIMEOUT_MS`、`SUPER_HEARTBEAT_MS` 等。
## Invariants
审批 5 分钟；内部提示 180 秒/空闲 90 秒；记忆抽取 90 秒；知识提示 180 秒/空闲 90 秒；恢复 120 秒。