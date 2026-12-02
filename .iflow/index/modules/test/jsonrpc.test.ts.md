## Responsibility
Tests JSON-RPC error rendering, NDJSON parsing and peer request/response behavior.
## Coupled files
`src/acp/jsonrpc.js`
## Contract
Covers errorMessage, context-overflow/rate-limit/thinking classifiers, frame limits and linked peers.
## Invariants
Errors never render [object Object]; oversized frames are rejected; linked peers correlate requests and responses.