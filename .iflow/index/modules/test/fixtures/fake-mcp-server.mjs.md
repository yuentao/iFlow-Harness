## Responsibility
Minimal MCP server fixture for broker tests. Supports stdio and `--ws` WebSocket JSON-RPC modes.
## Coupled files
`test/mcp-broker.test.ts`
## Contract
Serves `<name>_echo` and `<name>_slow` tools. Reads `FAKE_MCP_*` env vars. Logs spawns and inbound replies.
## Invariants
`FAKE_MCP_SPAWN_LOG` appends one line per process. `--ws` binds `127.0.0.1`. Inbound replies append JSON lines.