## Responsibility
Streams direct gateway chat completions over HTTP/HTTPS with SSE parsing and reasoning salvage.
## Coupled files
src/acp/jsonrpc.ts, src/acp/models-query.ts.
## Contract
Exports streamChatCompletion, parseSseLine, deepMergeExtraBody, normalizeCompletionsUrl, ThinkingMode.
## Invariants
Reasoning deltas never become the answer unless salvageFromReasoning is enabled.