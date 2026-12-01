## Responsibility
Stability regressions for the host MCP broker with mocked HTTP, HTTPS, and child_process transports.

## Coupled files
`src/acp/mcp-broker.js`

## Contract
Covers `McpBroker.start`, `prewarm`, `dispose`, SSE buffer flood, and HTTP 500 handshakes.

## Invariants
Repeated `dispose` calls are safe; oversized SSE input is exercised.