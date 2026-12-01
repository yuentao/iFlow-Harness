## Responsibility
Runs MCP broker for stdio, HTTP, SSE, and WebSocket upstreams.
## Coupled files
src/acp/protocol.ts
## Contract
Exports broker token header and broker config, request, reply, options, status types.
## Invariants
Request, upstream, and NDJSON frame bodies are capped at 8 MiB.