## Responsibility
Minimal offline MCP server used by `test/mcp-broker.test.ts`; speaks stdio JSON-RPC 2.0 by default and a loopback WebSocket mode with `--ws`.

## Coupled files
`test/mcp-broker.test.ts`

## Contract
Exposes `<name>_echo` and `<name>_slow` tools. Appends a spawn line to `FAKE_MCP_SPAWN_LOG`. Replies to server→client requests logged to `FAKE_MCP_REPLY_LOG`.

## Invariants
Requires `node:fs` and optional `ws` dependency. Writes WebSocket port to `FAKE_MCP_WS_PORT_FILE`. Inbound requests driven by `FAKE_MCP_INBOUND_METHODS`.
