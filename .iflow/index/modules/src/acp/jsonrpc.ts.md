## Responsibility
Implements NDJSON JSON-RPC peer transport, request routing, and error classification.

## Coupled files
No local imports shown; consumed by `./client.js`.

## Contract
Exports `JsonRpcPeer`, `NdjsonParser`, `JsonRpcErrorCode`, `errorMessage`, and error predicates.

## Invariants
Request IDs are monotonic; pending requests settle on matching response IDs.