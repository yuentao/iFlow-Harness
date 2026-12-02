## Responsibility
End-to-end tests of `McpBroker` against the fixture server and HTTP upstreams: remote proxy entries, token auth, stdio spawn, tool listing/calls, disposal and status changes.

## Coupled files
`src/acp/mcp-broker.ts`, `test/fixtures/fake-mcp-server.mjs`

## Contract
Imports `McpBroker` from `src/acp/mcp-broker.js` and `normalizeBrokerServers`. Uses `MCP_BROKER_TOKEN_HEADER` and posts JSON-RPC over `fetch`. Covers `start`, `statuses`, `prewarm` and tool calls through `childSession`.

## Invariants
Remote entries carry a token header; missing or wrong tokens yield JSON-RPC errors. Stdio spawns are logged to `spawns.log`; disposal kills the child by pid. HTTP upstreams see one init per session, and status changes fire `onChange`.
