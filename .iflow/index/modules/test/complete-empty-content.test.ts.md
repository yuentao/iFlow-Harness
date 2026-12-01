## Responsibility
Separates empty-content from failed streams in streamChatCompletion and covers parseSseLine plus reasoning salvage.

## Coupled files
- src/acp/complete.ts (parseSseLine, streamChatCompletion)
- src/acp/models-query.ts (ActiveEndpoint)

## Contract
Asserts empty-content when only reasoning deltas arrive. salvageFromReasoning extracts JSON from thinking text.

## Invariants
Each test spins a local SSE server on 127.0.0.1 and closes it in afterEach.
