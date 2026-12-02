## Responsibility
Persists QQ pending-authorized users and rejected openids to a bounded, atomic JSON file under Extension Host.

## Coupled files
`node:fs/promises`, `node:path`, `node:crypto`

## Contract
Exports `QqPendingUserStore`, `truncateQqPreview`, `QQ_PENDING_TTL_MS`, `QQ_PENDING_MAX_USERS`, `QQ_PENDING_MAX_REJECTED`, `QQ_PENDING_PREVIEW_CHARS`.

## Invariants
Writes are atomic via temp file + rename; users pruned by `ttlMs`; list capped at `QQ_PENDING_MAX_USERS`; rejected list capped at `QQ_PENDING_MAX_REJECTED`.
