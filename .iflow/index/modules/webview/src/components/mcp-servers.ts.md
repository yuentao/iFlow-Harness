## Responsibility
MCP 服务器字典与可编辑行之间的纯转换与结构比较工具。

## Coupled files
无外部导入；供设置页 MCP 服务器卡片使用。

## Contract
导出 `McpEntry`、`serversToEntries`、`entriesToServers`、`sameMcpServers`。

## Invariants
只取自有键（允许 __proto__、constructor 等合法名）；空名或重名抛 Error(name)；sameMcpServers 递归规范化并排序键后比较。