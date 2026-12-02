## Responsibility
Handles the session/transcript domain (`snapshot` and `blockPatch`), including payload eviction, super-transcript pruning and pending-switch confirmation.

## Coupled files
`shared/messages`
`shared/super-agent`
`webview/src/i18n`
`webview/src/store/handlers/context.ts`

## Contract
`handleSessionMessage: HostMessageHandler` applies `sanitizeTranscriptBlocks` and `evictBlockPayloads` with `EVICT_KEEP_BLOCKS`. `pruneSuperTranscripts` keeps only transcripts of existing child sessions.

## Invariants
`evictMemo` WeakMap caches evicted arrays per input array; passes are idempotent and identity-stable. Pending-switch timer is cleared on confirming snapshot/blockPatch.