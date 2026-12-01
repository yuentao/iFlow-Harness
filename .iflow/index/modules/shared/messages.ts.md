## Responsibility
定义 webview 与 host 共享的消息块类型，并切分系统提示。

## Coupled files
shared/super-agent.ts。

## Contract
导出 Block 系列接口、DiffHunkUi、splitSystemPromptSections 及 MAX_TOOL_OUTPUT_DISPLAY_CHARS。

## Invariants
工具输出显示上限常量取 64 * 1024。