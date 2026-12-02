## Responsibility
Owns per-session staged attachment temp directories, base64 decoded byte length, and age-based stale directory sweeping.

## Coupled files
No in-repo imports are shown; uses node:os, node:path, node:fs/promises.

## Contract
Exports ATTACHMENT_TMP_ROOT, ATTACHMENT_TMP_MAX_AGE_MS, base64DecodedByteLength, attachmentSessionDir, sweepStaleAttachmentDirs.

## Invariants
Staging root is under OS temp dir; session ids are sanitized; sweep is best-effort and never throws.