## Responsibility
Handles session snapshot and blockPatch messages, transcript sanitization, payload eviction and super-transcript pruning.

## Coupled files
Uses `webview/src/store/handlers/context.ts`; imports shared message helpers and `../../i18n`.

## Contract
`handleSessionMessage` evicts payloads, prunes super transcripts, applies patches, and updates pending switch state.

## Invariants
Eviction memo is keyed by blocks array; super transcripts keep only existing child sessions.