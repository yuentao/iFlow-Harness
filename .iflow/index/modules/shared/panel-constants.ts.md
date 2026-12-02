## Responsibility
panel 与 super-agent-host 共享的超时、间隔与上限常量的集中定义，零 VSCode 依赖。

## Coupled files
无 import 边；数值原样来自 panel 与 super-agent-host 的模块级常量。

## Contract
导出 APPROVAL_TIMEOUT_MS、INTERNAL_PROMPT_TIMEOUT_MS、INTERNAL_PROMPT_IDLE_MS、MEMORY_EXTRACT_TIMEOUT_MS、KNOWLEDGE_PROMPT_TIMEOUT_MS、KNOWLEDGE_PROMPT_IDLE_MS、SUPER_HEARTBEAT_MS、RESTORE_SETTLE_TIMEOUT_MS 等。

## Invariants
审批 5 分钟；内部提示 180s 硬超时 + 90s 空闲；知识索引 180s / 90s；心跳 1_500ms。
