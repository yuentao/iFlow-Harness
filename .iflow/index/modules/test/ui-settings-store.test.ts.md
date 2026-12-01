## Responsibility
Store-level tests for appearance presets and host settings application without mocking the store.

## Coupled files
shared/messages.ts, webview/src/store.ts

## Contract
Imports real store after acquiring VS Code API; verifies CSS variable updates and setHostSettings postMessage payload.

## Invariants
Defaults cover settings fields; postMessage calls match hostSettings wire shape; store state is real.