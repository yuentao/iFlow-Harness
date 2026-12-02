## Responsibility
Minimal offline MCP server for test/mcp-broker.test.ts. Speaks newline-delimited JSON-RPC 2.0 over stdio or a loopback WebSocket.

## Coupled files
test/mcp-broker.test.ts spawns it. node:fs writes the spawn and reply logs. ws backs --ws mode.

## Contract
Tools <name>_echo and <name>_slow. Flags --name and --ws. Env: FAKE_MCP_SPAWN_LOG, FAKE_MCP_REPLY_LOG, FAKE_MCP_INBOUND_METHODS, FAKE_MCP_WS_PORT, FAKE_MCP_WS_PORT_FILE.

## Invariants
One process per server across concurrent sessions. Inbound replies are logged as JSON lines. No real sampling or elicitation is claimed.
