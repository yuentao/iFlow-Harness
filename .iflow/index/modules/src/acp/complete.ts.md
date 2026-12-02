## Responsibility
Streams chat completions over HTTP(S) and parses SSE deltas.

## Coupled files
Imports `./jsonrpc.js`, `./models-query.js`, `../../shared/url.js`, `../../shared/reasoning-salvage.js`.

## Contract
Exports `streamChatCompletion`, `parseSseLine`, `normalizeCompletionsUrl`, `deepMergeExtraBody`.

## Invariants
Reasoning deltas are salvage-only; `empty-content` never promotes thinking text to answer.