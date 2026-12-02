## Responsibility
Vitest suite for QqPendingUserStore queue, persistence, TTL eviction, rejection set and preview truncation.

## Coupled files
src/qq/pending-users.js

## Contract
No exports; exercises addOrUpdate, record, approve, reject and list with temporary roots, fixed clock and logger.

## Invariants
Same openid accumulates counts; queue caps keep earliest firstSeenAt; changes persist atomically; previews truncate.