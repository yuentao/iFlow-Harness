## Responsibility
Unit tests for `errorMessage`, NDJSON parsing, peer request routing and error classification helpers.

## Coupled files

## Contract
Exercises `NdjsonParser`, `JsonRpcPeer`, `JsonRpcErrorCode`, `errorMessage`, `isContextOverflowError`, `isRateLimitError`, `isThinkingUnsupportedError`, `isTransientStreamError`. Links two peers over in-memory wires.

## Invariants
`errorMessage` never renders `[object Object]`. Oversized frames are rejected. Requests time out per the given timeout, with `0` meaning no timeout.