## Responsibility
webview 与宿主共享的消息块、会话状态与用量类型定义，附少量纯函数。

## Coupled files
摘要未给出 import 目标路径；类型由 webview 与宿主模块共同导入。

## Contract
导出 Block 联合（Text/Thought/Tool/SubAgent/Plan/Compression/InjectedContext）、SessionState、initialSessionState、emptySessionUsage、splitSystemPromptSections、validateAuthForm。

## Invariants
MAX_TOOL_OUTPUT_DISPLAY_CHARS = 64 * 1024；withoutPlanModes 对空值返回 null。
