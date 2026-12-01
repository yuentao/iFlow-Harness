## Responsibility
将 MCP 服务器状态、错误类型与上下文占用诊断为严重度、单行提示与后续操作。

## Coupled files
纯模块且无 vscode 依赖；消费 _iflow/mcp/status 状态视图。

## Contract
导出 McpDiagnosisSeverity、McpDiagnosis、McpDiagnosisInput、MCP_CONTEXT_TOKENS_WARN(8000) 与 diagnoseMcpServer。

## Invariants
errorKind 未知或缺失时回退匹配错误文本（如 ENOENT/npx）；提示文本为中文源字符串。