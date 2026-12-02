## Responsibility
Tests TurnChanges UI: requests turn changes, renders file rows, opens locations, reverts one file or a whole turn.
## Coupled files
Imports `shared/messages`, `webview/src/store`, `webview/src/components/TurnChanges`, `webview/src/i18n`.
## Contract
Asserts requestTurnChanges payload, row counts and diff totals, openLocation, revertTurnFile, and rollback dialog.
## Invariants
Keeps TurnChanges locale-aware and sends store-mediated messages through the mocked `send` function.