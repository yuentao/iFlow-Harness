## Responsibility
Tests context-occupancy warnings and compression actions.

## Coupled files
src/panel/panel.js, test/vscode-stub.js.

## Contract
Sets high usage context and handles webview messages. Inspects warning toasts and dismiss actions.

## Invariants
High occupancy emits the warning toast. The warning action is exposed for compression.