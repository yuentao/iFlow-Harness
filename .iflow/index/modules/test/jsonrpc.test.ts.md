## Responsibility
Unit tests for JSON-RPC error rendering, error classifiers and peer/parser round-trips.

## Coupled files
src/acp/jsonrpc.js

## Contract
Covers errorMessage, the four is* error classifiers, NdjsonParser and JsonRpcPeer.

## Invariants
errorMessage never renders "[object Object]". Message-less envelopes render as a compact summary.