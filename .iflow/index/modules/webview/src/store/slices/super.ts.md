## Responsibility
Super mode slice: child-session transcripts, residue confirm/list flow, and super profile model lists.

## Coupled files
`webview/src/store/runtime.ts`
`webview/src/store/types.ts`
`webview/src/i18n`
`shared/messages`

## Contract
Exports `SuperSlice` and `createSuperSlice`. Actions `respondSuperResidueConfirm`, `requestSuperResidueList`, `handleSuperResidueAction`, `requestSuperProfileModels`.

## Invariants
`superTranscripts` ride their own `superTranscript` channel, never main `blocks`. `respondSuperResidueConfirm` clears the request synchronously before sending. Only the matching request id may store `superProfileModelsView`.
