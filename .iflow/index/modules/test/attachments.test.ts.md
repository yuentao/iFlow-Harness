## Responsibility
Tests attachment session directory naming and stale temporary directory sweeping.
## Coupled files
`src/panel/attachments.js`; `test/attachments.test.ts`.
## Contract
Uses vitest, temp dirs, mtime backdating, and symlinks; asserts removed counts and skipped logs.
## Invariants
Sanitized ids cannot escape `ATTACHMENT_TMP_ROOT`. Sweep removes dirs past `ATTACHMENT_TMP_MAX_AGE_MS` and never throws.