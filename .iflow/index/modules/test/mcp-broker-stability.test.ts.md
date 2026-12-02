## Responsibility
Provides stability regressions for `McpBroker` transports using mocked `node:http`, `node:https`, and `node:child_process`.

## Coupled files
`src/acp/mcp-broker.js`.

## Contract
Forces handshake failures, SSE floods, dispose calls, and status updates deterministically.

## Invariants
`dispose()` is idempotent. Child processes and timers are cleaned up. Oversized upstream buffers are bounded.