## Responsibility
Streams SSE chat completions over HTTP/HTTPS with thinking-mode options and reasoning salvage.

## Coupled files
src/acp/jsonrpc.ts, src/acp/models-query.ts

## Contract
Exports streamChatCompletion, parseSseLine, normalizeCompletionsUrl, and deepMergeExtraBody.

## Invariants
Reasoning deltas are never returned as answer text unless salvageFromReasoning is enabled.