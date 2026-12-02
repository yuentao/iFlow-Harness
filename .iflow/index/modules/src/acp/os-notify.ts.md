## Responsibility
Delivers OS notifications via bundled terminal-notifier or SnoreToast, with platform fallbacks.

## Coupled files
Uses `node:fs`, `node:child_process`, `node:path`; reads `media/icon.png`.

## Contract
Exports `sendOsNotification`, `sanitizeNotifyText`, argument builders, and `OS_NOTIFY_OPEN_URI`.

## Invariants
Message text is sanitized and capped at 180 characters; spawns are guarded at 5 seconds.