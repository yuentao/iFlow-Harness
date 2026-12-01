## Responsibility
Handles session snapshot and blockPatch host messages, including transcript eviction and super transcript pruning.

## Coupled files
shared/messages; shared/super-agent; webview/src/store/handlers/context.ts; ../../i18n.

## Contract
Exports handleSessionMessage. Uses sanitizeTranscriptBlocks, applyBlockPatch, evictBlockPayloads, EVICT_KEEP_BLOCKS.

## Invariants
Eviction memo is WeakMap keyed by blocks. Super transcripts keep existing sessions. Pending-switch confirmation stays.