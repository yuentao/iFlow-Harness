## Responsibility
MCP broker for stdio, HTTP, SSE, and WebSocket upstreams.
## Coupled files
`src/acp/protocol.ts`.
## Contract
Exports token header, server config, upstream request/reply, options, and status types.
## Invariants
Uses 8 MiB body/frame caps and 5s server close timeout.