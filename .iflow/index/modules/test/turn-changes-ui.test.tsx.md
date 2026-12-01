## Responsibility
React/jsdom tests for TurnChanges summary, file opening, per-file undo, and whole-turn rollback.

## Coupled files
shared/messages.ts, webview/src/store.ts, webview/src/components/TurnChanges.tsx, webview/src/i18n.ts

## Contract
Mocks send; asserts requestTurnChanges, turnChanges reply, openLocation, revertTurnFile payloads and Chinese labels.

## Invariants
Wrong requestId is ignored; summary shows totals; rows open files; undo buttons call revertTurnFile.