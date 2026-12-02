# mcp-servers.ts

## Responsibility
MCP 服务器字典与可编辑行列表之间的纯转换与结构相等比较。

## Coupled files

## Contract
导出 `McpEntry`、`serversToEntries`、`entriesToServers`、`sameMcpServers`。`entriesToServers` 对空名或重名抛 `Error(name)`。

## Invariants
只取 own keys，允许 `__proto__` / `constructor` 等合法名。`sameMcpServers` 先规范化（数组递归、对象按 key 排序）再比较 JSON。
