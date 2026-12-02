## Responsibility
Unit tests for OS notification helpers: `sanitizeNotifyText`, `buildTerminalNotifierArgs`, `buildSnoreToastArgs`, path resolvers and `MAX_NOTIFY_CHARS`.

## Coupled files
`src/acp/os-notify.ts`. Uses `node:path` and the arch-derived `snoretoast-x64.exe` / `snoretoast-x86.exe` names.

## Contract
ANSI stripped, newlines collapsed; body capped at `MAX_NOTIFY_CHARS` with `…`; whitespace-only input returns the empty string.

## Invariants
terminal-notifier: `-group iflow-harness` + `vscode://` open URL. SnoreToast: short flags, branded appID, `-silent`; icon only when provided.
