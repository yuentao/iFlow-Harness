## Responsibility
内置 MCP 服务器模板目录与配置构建器。

## Coupled files
配置形状匹配 `src/acp/protocol.ts` 的 `McpServerStdio`。

## Contract
导出 `MCP_CATALOG`、`catalogFieldLabel`、`buildCatalogConfig`。

## Invariants
模板为 npx stdio 服务器；不包含需要密钥的服务器。