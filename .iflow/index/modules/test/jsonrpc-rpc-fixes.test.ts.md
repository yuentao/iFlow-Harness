## Responsibility
Regression tests for inbound reply write failure fallback and frame limits in the ACP JSON-RPC layer.

## Coupled files

## Contract
Uses `JsonRpcPeer` and `NdjsonParser` with an 8 MiB `FRAME_LIMIT`. Covers inbound tracking, write-throw rejection of pending outbound, oversized frames and multibyte payloads. Closes timeouts.

## Invariants
Inbound tracking clears after a successful reply. A throwing write leaves no dangling inbound request. Oversized frames emit errors without crashing the parser.