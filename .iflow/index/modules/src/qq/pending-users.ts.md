## Responsibility
Persistence for QQ pending-authorization users: TTL pruning, user/rejected capacity caps and atomic JSON writes.

## Coupled files
Imports `node:crypto`, `node:fs/promises` and `node:path`; store options are supplied by the caller.

## Contract
Exports `QqPendingUserStore`, `truncateQqPreview`, `QQ_PENDING_TTL_MS`, `QQ_PENDING_MAX_USERS`, `QQ_PENDING_MAX_REJECTED`, `QQ_PENDING_PREVIEW_CHARS`, `QQ_PENDING_DROPPED_TOAST_COOLDOWN_MS`.

## Invariants
TTL is 7 days, at most 50 users and 100 rejected ids. Writes are serialized and go through a temp file plus rename.