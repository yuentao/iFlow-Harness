## Responsibility
声明扩展宿主与 webview 间共享的会话、消息块、审批、用量及认证 UI 类型与辅助函数。

## Coupled files
大纲未展示完整 import 路径；由扩展与 webview 消息协议共享。

## Contract
导出 Block、SessionState、SessionUsageUi、AuthUiState 等接口及 validateAuthForm、initialSessionState。

## Invariants
MAX_TOOL_OUTPUT_DISPLAY_CHARS 为 64 * 1024；SessionSnapshotTail 省略 blocks 字段。