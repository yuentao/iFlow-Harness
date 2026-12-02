## Responsibility
Pins text sanitising and platform-specific notifier argv construction in `src/acp/os-notify.js`.

## Coupled files
`src/acp/os-notify.js` — the only module under test. `node:path` supplies `join`.

## Contract
Covers `sanitizeNotifyText`, `buildTerminalNotifierArgs`, `buildSnoreToastArgs`, `buildOsascriptNotificationScript`, `darwinTerminalNotifierPath`, `windowsSnoreToastPath`, `MAX_NOTIFY_CHARS`.

## Invariants
ANSI escapes are stripped. Body caps at `MAX_NOTIFY_CHARS` with an ellipsis. terminal-notifier argv ends with the branded click-through URL.
