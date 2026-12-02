## Responsibility
把单个 MCP 服务器的状态视图映射为严重级别、单行提示与最有用的一项后续动作。

## Coupled files
（无已确认引用方）

## Contract
导出 `McpDiagnosisSeverity`、`McpDiagnosis`、`McpDiagnosisInput`、`MCP_CONTEXT_TOKENS_WARN`（8000）、`MCP_CONTEXT_HINT`、`MCP_SCHEMA_OMITTED_HINT`、`diagnoseMcpServer(input)`。

## Invariants
纯函数，无 vscode 依赖；提示为中文源串，由 webview 词典翻译。
未分类或缺失的 `errorKind` 回退到原文匹配，`spawn ENOENT` 仍须给出「命令不可用」建议。
