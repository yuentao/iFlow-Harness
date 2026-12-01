## Responsibility
Delivers OS notifications via terminal-notifier, SnoreToast, or osascript fallback.
## Coupled files
No coupled files confirmed in excerpt.
## Contract
Exports sendOsNotification, sanitizeNotifyText, buildTerminalNotifierArgs, buildSnoreToastArgs, OS_NOTIFY_OPEN_URI.
## Invariants
Notification text is sanitized and capped at MAX_NOTIFY_CHARS.