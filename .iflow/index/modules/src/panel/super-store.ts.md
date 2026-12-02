## Responsibility
Persists super-session archives and transcript snapshots under a base directory. Classifies archive damage and recovery state.

## Coupled files
No repo-internal paths are confirmable from the provided outline. Imports `node:crypto` `createHash`.

## Contract
Exports archive/transcript read, write, delete and list helpers plus classifySuperRecovery and fingerprint helpers.

## Invariants
Filenames sanitize session ids and append a sha256 prefix. Diagnostics are capped by MAX constants.