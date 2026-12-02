## Responsibility
Vitest suite for attachment session directories and stale-directory sweeping.

## Coupled files
Coupled to src/panel/attachments, node:fs, node:os, and vitest.

## Contract
Tests sanitized session ids and sweeping of directories older than ATTACHMENT_TMP_MAX_AGE_MS.

## Invariants
The sweep must not throw on missing roots or vanishing entries; symlink entries are skipped.