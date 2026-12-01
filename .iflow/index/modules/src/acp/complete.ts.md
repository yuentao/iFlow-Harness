## Responsibility
Streams chat completions over HTTP/HTTPS with SSE parsing and reasoning salvage.
## Coupled files
shared/url.ts via URL helpers import.
## Contract
Exports completion types, deepMergeExtraBody, normalizeCompletionsUrl, parseSseLine, streamChatCompletion.
## Invariants
SSE handles reasoning salvage; idle timeout aborts; transport chosen by URL protocol.