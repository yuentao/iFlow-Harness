## Responsibility
Implements NDJSON framing, JsonRpcPeer messaging, and error formatting or classification helpers.

## Coupled files
None directly; consumed by src/acp/client.ts and src/acp/complete.ts.

## Contract
Exports JsonRpcPeer, NdjsonParser, JsonRpcErrorCode, errorMessage, and error classifiers.

## Invariants
NdjsonParser splits messages on newline boundaries; peer correlates responses by request id.