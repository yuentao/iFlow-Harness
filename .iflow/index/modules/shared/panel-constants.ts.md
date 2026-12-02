## Responsibility
集中定义面板与主控共享的审批、内部纯文本、记忆提取、索引生成与子会话超时常量。

## Coupled files
无直接导入；注释说明由面板与主控模块共享使用。

## Contract
导出 APPROVAL_TIMEOUT_MS、INTERNAL_PROMPT_TIMEOUT_MS、MEMORY_EXTRACT_TIMEOUT_MS 等 10 个常量。

## Invariants
零 VSCode 依赖；审批超时 5 分钟，/init 跳过按钮延迟 30 秒，归档节流 800ms，心跳 1500ms。