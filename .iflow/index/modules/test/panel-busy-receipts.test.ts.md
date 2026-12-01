## Responsibility
Tests host-side busy state and failure receipts for async panel operations.

## Coupled files
Imports ChatPanel, acp/models-query, vscode types.

## Contract
Vitest suite; uses temp dirs and seeded CLI history.

## Invariants
Initializing lock carries a reason; webview message routing catches errors.