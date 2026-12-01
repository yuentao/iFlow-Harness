# 模块 shared/mcp-diagnosis.ts

- 路径: shared/mcp-diagnosis.ts
- 符号数: 7

## Responsibility

- 由源文件 `shared/mcp-diagnosis.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- shared/mcp-diagnosis.ts

## Contract

### 关键导出

- MCP_CONTEXT_HINT | const | export const MCP_CONTEXT_HINT = "该服务器工具声明较大，会持续占用上下文预算，可考虑精简或禁用不常用的服务器";
- MCP_CONTEXT_TOKENS_WARN | const | export const MCP_CONTEXT_TOKENS_WARN = 8000;
- MCP_SCHEMA_OMITTED_HINT | const | export const MCP_SCHEMA_OMITTED_HINT = "部分工具参数结构过大已省略，模型可能无法正确调用这些工具";
- McpDiagnosis | interface | export interface McpDiagnosis {
- McpDiagnosisInput | interface | export interface McpDiagnosisInput {
- McpDiagnosisSeverity | type | export type McpDiagnosisSeverity = "ok" | "warn" | "error";
- diagnoseMcpServer | function | export function diagnoseMcpServer(input: McpDiagnosisInput): McpDiagnosis {

### 显著依赖

- (none)

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/mcp-diagnosis.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
