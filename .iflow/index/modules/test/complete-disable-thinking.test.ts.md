## Responsibility
Tests internal completion disable-thinking payloads and fallback with a local fake OpenAI-compatible SSE gateway.

## Coupled files
`src/acp/complete.ts`, `src/acp/internal-completion.ts`, `src/acp/models-query.ts`

## Contract
Exercises `deepMergeExtraBody`, `streamChatCompletion`, `createInternalCompletion`, and both disabled-body constants.

## Invariants
Fake servers close in `afterEach`; bodies are captured in order; fallback test rejects call 1 and succeeds call 2.