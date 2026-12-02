## Responsibility
Delivers OS-level desktop notifications on macOS and Windows using native helper binaries.

## Coupled files
None in batch; comment notes policy lives in shared/notifications.ts.

## Contract
Exports sendOsNotification, runQuiet, sanitizeNotifyText, path/arg builders, and constants.

## Invariants
Strips ANSI escapes, caps text at MAX_NOTIFY_CHARS (180), and guards spawn at 5000 ms.