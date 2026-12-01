## Responsibility
Tests the /compress command flow and compression state.

## Coupled files
src/panel/panel.js, shared/messages.js, test/vscode-stub.js.

## Contract
Stubs promptWithRetry and dispatch. Sends compress commands and inspects prompt blocks and toasts.

## Invariants
Compression sets compressing state. Context refs and cancel paths are preserved.