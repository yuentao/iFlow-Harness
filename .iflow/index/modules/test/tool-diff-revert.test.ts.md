## Responsibility
Disk-level regression tests for tool diff revert, turn-file revert, and hunk selection writes.

## Coupled files
Imports `src/panel/tool-diff-service.js`, `shared/hunks.js`, `shared/turn-changes.js`, and `shared/messages.js`.

## Contract
Asserts revert paths call `vscode.workspace.fs.writeFile`, produce expected bytes, and skip protected writes.

## Invariants
Reverts write through host file service; hunk replay keeps selected changes; protected writes are conditional.