## Responsibility
Implements JSON-RPC peer transport, NDJSON framing, error classifiers, and wire tap for ACP.
## Coupled files
src/acp/client.ts, src/acp/complete.ts.
## Contract
Exports JsonRpcPeer, NdjsonParser, errorMessage, error classifiers, JsonRpcErrorCode.
## Invariants
Classifies context overflow, request timeout, rate limit, thinking unsupported, transient stream errors.