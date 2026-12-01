## Responsibility
Tests panel dispose and session-deletion teardown.

## Coupled files
src/panel/panel.js, src/acp/client.js, src/acp/models-query.js, test/vscode-stub.js.

## Contract
Seeds CLI history and mock ACP agent. Drives dispose, ensureClient, deleteUserMessage, and transcript persistence.

## Invariants
Dispose cancels in-flight connect. Session deletion persists transcripts and surfaces DisposedError.