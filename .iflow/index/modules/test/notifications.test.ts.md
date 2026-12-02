## Responsibility
Pins OS notification gating in `shared/notifications.js`: policy tiers, user-watching checks and the throttle/cooldown gate.

## Coupled files
`shared/notifications.js` — the only module under test.

## Contract
Covers `osNotifyAllowed`, `isUserWatching`, `gateOsNotification`, `initOsNotifyGate`, `isDuplicateNotificationBlock`, `OS_NOTIFY_THROTTLE_MS`, `OS_NOTIFY_CONTENT_COOLDOWN_MS`.

## Invariants
`approvals` tier covers blocking card events only. Unknown setting values fail closed. Visible and focused panel never fires.
