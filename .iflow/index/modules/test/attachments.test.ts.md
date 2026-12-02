## Responsibility
Tests `attachmentSessionDir` and `sweepStaleAttachmentDirs` from `src/panel/attachments` for attachment staging cleanup.

## Coupled files
- `src/panel/attachments.ts`

## Contract
Exports under test: `ATTACHMENT_TMP_MAX_AGE_MS`, `ATTACHMENT_TMP_ROOT`, `attachmentSessionDir`, `sweepStaleAttachmentDirs`. The sweep accepts a `root` test hook.

## Invariants
Session ids are sanitized so they cannot escape the root. Sweep never throws on missing root or vanishing entries. Stale dirs past max age are removed.