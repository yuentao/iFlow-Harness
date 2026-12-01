## Responsibility
jsdom UI test for TurnChanges: changed-file summary, open location, file revert, turn rollback, help.
## Coupled files
Uses shared/messages.js, webview/src/store, webview/src/components/TurnChanges, webview/src/i18n.
## Contract
Mocks send; asserts requestTurnChanges, openLocation, revertTurnFile, dialog and help interactions.
## Invariants
Requires jsdom; resets send before each; unmounts root and clears locale after each.