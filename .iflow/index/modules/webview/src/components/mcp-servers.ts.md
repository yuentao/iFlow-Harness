## Responsibility
MCP 服务器配置与可编辑行之间的转换、比较工具。

## Coupled files
无仓库内耦合文件。

## Contract
导出 `McpEntry`、`serversToEntries`、`entriesToServers`、`sameMcpServers`。

## Invariants
`entriesToServers` 拒绝空名/重名；`sameMcpServers` 用 canonical JSON 结构比较。