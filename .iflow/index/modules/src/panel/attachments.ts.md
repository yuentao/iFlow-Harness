## Responsibility
Stores and sweeps staged drop/paste attachment files in temp storage.

## Coupled files
No coupled files confirmed.

## Contract
Exports temp-root constants, base64DecodedByteLength, attachmentSessionDir, sweepStaleAttachmentDirs.

## Invariants
Stale dirs older than ATTACHMENT_TMP_MAX_AGE_MS are removed under ATTACHMENT_TMP_ROOT.