## Responsibility
Store-level tests for appearance presets: CSS variable application and setHostSettings wire send.
## Coupled files
Imports shared/messages and dynamically imports webview/src/store.
## Contract
Builds HostSettingsUi fixture; mocks acquireVsCodeApi.postMessage; asserts CSS vars and sent messages.
## Invariants
Runs under jsdom; uses real store, not mocked SettingsModal.