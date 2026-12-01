## Responsibility
提供内置 MCP 服务器模板目录及配置构建器。

## Coupled files
配置形状对应 `src/acp/protocol.ts` 的 `McpServerStdio`。

## Contract
导出 `McpCatalogField`、`McpCatalogEntry`、`MCP_CATALOG`、`catalogFieldLabel`、`buildCatalogConfig`。

## Invariants
纯数据与纯构建器，零 vscode 依赖；模板为 npx stdio，无必需密钥。