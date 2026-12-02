## Responsibility
Tests the OS notification policy gate, watching check, throttle/cooldown and duplicate blocking.

## Coupled files
`../shared/notifications.js`.

## Contract
Imports `osNotifyAllowed`, `isUserWatching`, `gateOsNotification`, `initOsNotifyGate`, `isDuplicateNotificationBlock`, `OS_NOTIFY_THROTTLE_MS`, `OS_NOTIFY_CONTENT_COOLDOWN_MS`.

## Invariants
Unknown setting values fail closed; `approvals` covers only `approval` and `question`; `turnDone`, `childDone` and `superReport` are `all`-tier only.
