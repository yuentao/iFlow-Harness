## Responsibility
Tests top-bar state chip and new-session controls while `superWaiting` is true.

## Coupled files
Uses `webview/src/App`, `shared/messages`, and mocks `webview/src/store` and `webview/src/i18n`.

## Contract
Checks no duplicate busy chip, stop and delegate buttons, and disabled new-session action.

## Invariants
`superWaiting` must keep top-bar new-session disabled during waiting.