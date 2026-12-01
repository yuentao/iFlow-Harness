## Responsibility
Tests top bar new session button availability during restore replaying.

## Coupled files
webview/src/App, shared/messages, test/helpers/store-mock, webview/src/store, webview/src/i18n.

## Contract
Renders App with mocked store and i18n. Asserts button enabled during replaying.

## Invariants
Other busy states stay disabled. Tooltip explains abandoning restore and starting new session.