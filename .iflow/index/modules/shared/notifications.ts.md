## Responsibility
Pure OS-level notification gating: decides whether a toast fires for approval, question, turn-done, child-done and super-report events.

## Coupled files
Consumed by the host panel and super-agent host. Related constants live in `shared/panel-constants.ts`.

## Contract
Exports `OsNotifyEvent`, `OS_NOTIFY_THROTTLE_MS` (5_000), `OS_NOTIFY_CONTENT_COOLDOWN_MS` (60_000), `OsNotifyGate`, `initOsNotifyGate`, `OsNotifyDecision`, `OsNotifyBlockReason`, `osNotifyAllowed`, `isDuplicateNotificationBlock`, `isUserWatching`, `gateOsNotification`.

## Invariants
Approval and question are the blocking tier. Focus gate uses the panel `visible` state, not `document.hidden`. Duplicate notifications are suppressed by throttle and content cooldown.