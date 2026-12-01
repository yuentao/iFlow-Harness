## Responsibility
Tests errorMessage formatting, NdjsonParser framing, JsonRpcPeer request/timeout.

## Coupled files
`src/acp/jsonrpc.js`

## Contract
Covers errorMessage, isContextOverflowError, isRateLimitError, isThinkingUnsupportedError, isTransientStreamError.

## Invariants
errorMessage never renders [object Object]; parser enforces 8 MB frame limit.