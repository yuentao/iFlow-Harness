## Responsibility
Vitest suite for `ChatPanel` approval diffs: builds a fake `vscode` context and inspects pending-approval state.

## Coupled files
Imports `../src/panel/panel.js`, `../src/acp/protocol.js` and `../shared/messages.js`; stubs the `vscode` module.

## Contract
Test-only helpers `makeContext`, `makeWatchers`, `permissionRequest` and `shownApproval`; no production exports.

## Invariants
Payloads over 256 KB are exercised; per-test temp storage directories are created and removed afterwards.