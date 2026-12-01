## Responsibility
共享 UI 消息模型与辅助函数：会话块、工具/子代理、上下文、认证、用量与初始状态。
## Coupled files
输入 outline 的 import 目标被截断，无法确认全部耦合文件。
## Contract
导出 `Block`、`SessionState`、`initialSessionState`、`emptySessionUsage`、`validateAuthForm`、`splitSystemPromptSections` 等。
## Invariants
`MAX_TOOL_OUTPUT_DISPLAY_CHARS` 为 64*1024；`withoutPlanModes` 去除计划模式；类型供 host/webview 共用。