## Responsibility
Tests `streamChatCompletion` empty-content versus failure and reasoning salvage from local SSE responses.

## Coupled files
`src/acp/complete.ts`, `src/acp/models-query.ts`

## Contract
Exercises `parseSseLine`, `streamChatCompletion`, `ActiveEndpoint`, and `salvageFromReasoning` options.

## Invariants
Local gateway streams SSE; `afterEach` closes all servers; reasoning-only before `[DONE]` yields `empty-content`.