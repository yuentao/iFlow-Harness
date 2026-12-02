## Responsibility
Handles the Super Agent domain: child transcripts, residue cleanup handshakes and the super-profile model list.

## Coupled files
`shared/messages`
`webview/src/store/handlers/context.ts`
`webview/src/store/handlers/index.ts`

## Contract
`handleSuperMessage: HostMessageHandler` claims `superTranscript`, `superResidueConfirm`, `superResidueList`, `superProfileModels`. Transcript blocks pass through `sanitizeTranscriptBlocks` then `evictBlockPayloads` with `EVICT_KEEP_BLOCKS`.

## Invariants
Stale `requestId` replies are claimed and rejected. A `superTranscript` patch with `from` beyond the known length requests the full transcript and is dropped.