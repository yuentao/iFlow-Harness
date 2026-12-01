## Responsibility
将 MCP 服务器状态映射为严重级别、提示与后续动作。

## Coupled files
消费 MCP 状态字段；摘录未列具体导入文件。

## Contract
导出 `McpDiagnosisSeverity`、`McpDiagnosis`、`McpDiagnosisInput`、`diagnoseMcpServer` 及上下文提示常量。

## Invariants
纯函数，零 vscode 依赖；未知错误类型回退到原始错误文本。