# test/mcp-broker.test.ts

## Responsibility
End-to-end broker tests: starts `McpBroker`, drives JSON-RPC through the proxy and checks spawn logs and dispose.

## Coupled files
`src/acp/mcp-broker.ts` (`McpBroker`); fake upstream server from `test/fixtures/fake-mcp-server.mjs`.

## Contract
Covers stdio spawn, token auth, JSON-RPC tools/list and tools/call, dispose by PID, and HTTP/SSE upstream sessions.

## Invariants
Temp dirs under `os.tmpdir()` are cleaned up via a `cleanups` stack. `waitFor` polls up to 15s instead of fixed sleeps.