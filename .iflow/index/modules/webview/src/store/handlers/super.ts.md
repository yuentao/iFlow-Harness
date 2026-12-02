## Responsibility
Handles Super Agent child transcripts, residue confirmations/lists and super-profile model lists.

## Coupled files
Uses `webview/src/store/handlers/context.ts` and shared message helpers.

## Contract
`handleSuperMessage` appends or replaces transcripts, sanitizes and evicts blocks, and pairs requestId replies.

## Invariants
Stale requestId replies are claimed but rejected; missed transcript patches request a full transcript.