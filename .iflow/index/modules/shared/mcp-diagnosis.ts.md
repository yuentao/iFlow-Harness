## Responsibility
将 MCP 服务器状态映射为严重级别、提示与后续动作。

## Coupled files
摘录未显示本地 import；纯函数无 vscode 依赖。

## Contract
导出 `diagnoseMcpServer`、`McpDiagnosis`、`McpDiagnosisInput` 与提示常量。

## Invariants
`errorKind` 未知时回退到原始错误文本；连接服务器上下文超 8000 token 时告警。