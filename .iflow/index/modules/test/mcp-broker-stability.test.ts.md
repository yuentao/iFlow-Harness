# test/mcp-broker-stability.test.ts

## Responsibility
Stability regressions for `McpBroker`: handshake failures, dangling timers, idempotent dispose and runaway buffers.

## Coupled files
`src/acp/mcp-broker.ts` (`McpBroker`); node:http, node:https and node:child_process are mocked through `vi.hoisted`.

## Contract
Covers prewarm, start with sse/stdio servers, repeated `dispose()`, HTTP 500 and oversized event-stream payloads.

## Invariants
Spawn, execFile and request counts are tracked in a hoisted mock object. Microtasks are flushed before assertions.