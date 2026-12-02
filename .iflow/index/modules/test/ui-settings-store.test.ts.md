## Responsibility
Tests real settings store behavior for appearance presets and host settings wire sends.
## Coupled files
Imports `shared/messages` and `webview/src/store`; stubs `acquireVsCodeApi` and `postMessage`.
## Contract
Asserts `setHostSettings` postMessage payloads and CSS variable updates from appearance settings.
## Invariants
Uses the real `useChat` store rather than a mocked store; runs in jsdom with a mocked VS Code API.