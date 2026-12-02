## Responsibility
提供内置 npx stdio MCP 服务器模板目录与表单配置构建函数。

## Coupled files
无 vscode 依赖；配置结构对齐 src/acp/protocol.ts 的 McpServerStdio。

## Contract
导出 McpCatalogField、McpCatalogEntry、MCP_CATALOG、catalogFieldLabel 与 buildCatalogConfig。

## Invariants
纯数据与纯构建器；不含需密钥的服务器模板；必填字段为空时拒绝生成配置。