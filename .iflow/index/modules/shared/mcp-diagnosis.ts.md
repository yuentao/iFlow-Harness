## Responsibility
MCP 服务器健康诊断：把状态里的 error / errorKind 映射为 severity、一行提示与后续动作。纯函数，零 vscode 依赖。

## Coupled files
无内部 import 边。提示文案为中文源串，由 webview 字典翻译。

## Contract
导出 MCP_CONTEXT_TOKENS_WARN = 8000、MCP_CONTEXT_HINT、MCP_SCHEMA_OMITTED_HINT 与 diagnoseMcpServer(input: McpDiagnosisInput): McpDiagnosis。

## Invariants
errorKind 缺失或未知时回退到 error 文本匹配；`spawn ENOENT` / npx 未找到仍判为命令不可用。
