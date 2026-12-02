## Responsibility
Proxies MCP servers over HTTP and upstream transports for ACP sessions.

## Coupled files
Uses `node:child_process` and `node:path`; no local imports shown in outline.

## Contract
Exports `McpBroker`, `normalizeBrokerServers`, `buildStdioSpawn`, `MCP_BROKER_TOKEN_HEADER`.

## Invariants
Request and frame bodies are capped at 8 MiB; broker token header is `x-iflow-mcp-broker`.