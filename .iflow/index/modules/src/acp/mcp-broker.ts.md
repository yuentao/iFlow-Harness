## Responsibility
本地 MCP broker，聚合 stdio/http/sse/websocket 上游并转发工具列表与请求。
## Coupled files
src/acp/protocol.ts
## Contract
导出 McpBroker、normalizeBrokerServers、buildStdioSpawn、MCP_BROKER_TOKEN_HEADER 及配置/状态类型。
## Invariants
请求体上限 8 MiB；Windows stdio 经 cmd.exe 解析；server 关闭超时 5s。