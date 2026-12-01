## Responsibility
End-to-end tests for MCP broker startup, remote proxy sessions, and disposal.

## Coupled files
`src/acp/mcp-broker.js`, `test/fixtures/fake-mcp-server.mjs`

## Contract
Uses the fake MCP server; covers stdio, HTTP, websocket normalization, token auth, and tool calls.

## Invariants
Remote proxies expose `MCP_BROKER_TOKEN_HEADER`; dispose path uses spawned child pids.