## Responsibility
Unit tests for OS notification text sanitizing and platform command builders.

## Coupled files
Uses os-notify helpers, node:path and Vitest.

## Contract
Covers sanitizeNotifyText, terminal-notifier args, SnoreToast args and platform paths.

## Invariants
ANSI escapes are stripped. Bodies cap at MAX_NOTIFY_CHARS with ellipsis.