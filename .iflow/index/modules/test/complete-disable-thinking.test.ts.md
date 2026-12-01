## Responsibility
Locks DISABLE_THINKING_EXTRA_BODY and the retry fallback of createInternalCompletion against a real local SSE gateway.

## Coupled files
- src/acp/complete.ts (deepMergeExtraBody, streamChatCompletion)
- src/acp/internal-completion.ts (createInternalCompletion, extra-body constants)
- src/acp/models-query.ts (ActiveEndpoint)

## Contract
Asserts extra-body merge, thinking suppression, and fallback when call one rejects and call two succeeds.

## Invariants
Fake servers listen on 127.0.0.1 and close after each test. Options use 5s timeout and 1s idle.
