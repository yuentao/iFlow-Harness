## Responsibility
Regression suite for JsonRpcPeer inbound tracking and NdjsonParser framing.
## Coupled files
`src/acp/jsonrpc.js`
## Contract
Covers async inbound handlers, reply-write failures, frame limits, large payloads and prompt timeouts.
## Invariants
Successful replies clear inbound state; write failures reject pending outbound work without dangling requests.