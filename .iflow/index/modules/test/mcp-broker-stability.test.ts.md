## Responsibility
Stability regressions for the host-side MCP broker: handshake failures, dangling timers and runaway buffers, with all transports driven by mocked `node:http`, `node:https` and `node:child_process`.

## Coupled files
`src/acp/mcp-broker.ts`

## Contract
Imports `McpBroker` from `src/acp/mcp-broker.js`. Exercises `McpBroker.start`, `prewarm`, `dispose`, `statuses` and a `servers` config with `stdio`, `sse` and remote URLs. Mocks fake servers, child `spawn` and `execFile`; asserts `destroy`/`kill` counts.

## Invariants
`dispose()` is idempotent across repeated calls. SSE buffering must be bounded (5 MB flood case is pinned). Unauthorized and non-200 responses surface as errors without leaving timers or sockets behind.
