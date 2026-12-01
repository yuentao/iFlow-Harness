## Responsibility
宿主与 webview 共享的消息协议类型、会话状态与初始状态辅助函数。
## Coupled files
未在摘要中确认具体耦合文件。
## Contract
导出 `Block`、`SessionState`、`SessionUsageUi`、`validateAuthForm`、`initialSessionState`、`emptySessionUsage`。
## Invariants
`MAX_TOOL_OUTPUT_DISPLAY_CHARS` 为 64 KiB；`withoutPlanModes` 去除计划模式；初始状态由工厂函数生成。