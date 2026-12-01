## Responsibility
Brokers MCP servers over stdio, HTTP, SSE, and WebSocket for ACP sessions.
## Coupled files
No coupled files confirmed in excerpt.
## Contract
Exports McpBroker, normalizeBrokerServers, buildStdioSpawn, MCP_BROKER_TOKEN_HEADER.
## Invariants
Enforces request/body/frame size limits and upstream request timeout.