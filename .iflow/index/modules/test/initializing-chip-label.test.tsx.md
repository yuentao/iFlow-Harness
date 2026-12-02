## Responsibility
Regression suite for the webview busy chip copy keyed by InitializingReason.
## Coupled files
`webview/src/App`, `shared/messages`, `webview/src/store`, `webview/src/i18n`, `test/helpers/store-mock`
## Contract
Renders App in jsdom and asserts busy text for each InitializingReason.
## Invariants
Known reasons select reason-specific copy; missing reason falls back to new-session text.