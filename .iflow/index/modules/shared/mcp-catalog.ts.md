## Responsibility
设置卡片「模板目录」的内置 MCP 服务器模板数据与纯构建函数。

## Coupled files
`src/acp/protocol.ts`

## Contract
导出 `McpCatalogEntry`、`McpCatalogField`、`MCP_CATALOG`、`catalogFieldLabel(entry, key)`、`buildCatalogConfig(...)`。

## Invariants
模板均为 npx stdio 服务器，无 shell shim，不要求密钥。
生成的 `mcpServers` 形状须匹配 `src/acp/protocol.ts` 的 `McpServerStdio` 契约。
