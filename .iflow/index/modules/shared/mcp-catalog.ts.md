## Responsibility
内置 MCP 服务器模板目录，并由表单值构建 mcpServers 配置。

## Coupled files
摘录中未见 import。

## Contract
导出 MCP_CATALOG、catalogFieldLabel、buildCatalogConfig 及两个接口类型。

## Invariants
零 vscode 依赖；模板均为 npx stdio，且刻意不含需要密钥的服务器。