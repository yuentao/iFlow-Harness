## Responsibility
Tests ChatPanel dispose, in-flight connect cancellation, and session cleanup.

## Coupled files
Imports ChatPanel, AcpClient, acp/models-query, rm-temp-dir, vscode-stub.

## Contract
Vitest suite; uses mock ACP agent and temp dirs.

## Invariants
Dispose cancels connect; nodePath override set; persisted transcript checked.