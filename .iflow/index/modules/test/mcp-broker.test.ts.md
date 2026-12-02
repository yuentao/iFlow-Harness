## Responsibility
Integration tests `McpBroker` against a fake MCP server and mocked HTTP upstreams.

## Coupled files
`src/acp/mcp-broker.js`, `test/fixtures/fake-mcp-server.mjs`.

## Contract
Covers `normalizeBrokerServers`, remote proxies, token headers, JSON-RPC tool calls, and status changes.

## Invariants
Remote endpoints require `MCP_BROKER_TOKEN_HEADER`. Disposal kills spawned child processes. Unauthorized proxy requests fail.