## Responsibility
Tests compress command behavior in ChatPanel, including cancel and prompt flow.

## Coupled files
Imports ChatPanel, shared/messages, vscode-stub.

## Contract
Vitest suite; captures prompt calls and toasts.

## Invariants
Compressing flag observed; promptWithRetry mocked; dispatch spawn mocked.