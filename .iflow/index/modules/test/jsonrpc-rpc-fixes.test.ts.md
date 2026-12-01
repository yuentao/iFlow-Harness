## Responsibility
Regression tests for JSON-RPC inbound reply write-failure fallback and frame limits.

## Coupled files
`src/acp/jsonrpc.js`

## Contract
Covers pendingInboundCount, write-throw rejection, 8 MB frame limit, UTF-8 byte size.

## Invariants
Write failure rejects pending outbound; inbound cleared after successful reply.