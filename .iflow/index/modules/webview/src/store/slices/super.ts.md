## Responsibility
Super/child session transcripts, residue confirmation and list, and profile model requests.

## Coupled files
- `webview/src/store/runtime.ts`

## Contract
Exports `SuperSlice`, `createSuperSlice`. Provides residue and profile-model request actions.

## Invariants
Child transcripts use `superTranscript`, not `blocks`. Confirmation clears before send. Request IDs pair responses.