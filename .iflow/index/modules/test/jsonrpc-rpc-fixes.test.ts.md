## Responsibility
Regression tests for JsonRpcPeer inbound request tracking and NdjsonParser frame limits.

## Coupled files
src/acp/jsonrpc.js

## Contract
Covers pendingInboundCount, inbound request handlers, a failing reply write, and the 8 MiB frame cap.

## Invariants
A successful reply clears inbound tracking. A thrown write rejects pending outbound requests instead of hanging.