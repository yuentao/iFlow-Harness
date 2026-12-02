## Responsibility
Verifies UI guards while init index runs: new session, session switching, and sending are disabled.

## Coupled files
Links `webview/src/App`, `webview/src/components/Composer`, and `webview/src/store/handlers/ui`.

## Contract
Exercises buttons, shortcuts, Enter send, and `handleUiMessage` terminal progress with `test/helpers/store-mock`.

## Invariants
During `initIndexRunning`, new session, switching, and sending are disabled; terminal progress restores them.