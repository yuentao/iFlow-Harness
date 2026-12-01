## Responsibility
Normalizes MCP server configs and brokers stdio, HTTP, SSE, and WebSocket upstream calls.

## Coupled files
Outline imports truncated; uses McpToolView concepts from src/acp/protocol.ts.

## Contract
Exports McpBroker, normalizeBrokerServers, buildStdioSpawn, and MCP_BROKER_TOKEN_HEADER.

## Invariants
Caps request, upstream, and NDJSON frames at 8 MiB and tool listing JSON budget at 4 MiB.