## Responsibility
Builds full `snapshot` or incremental `blockPatch` wire messages from SessionState.
## Coupled files
- src/panel/store.ts
## Contract
Exports buildSnapshotMessage, SnapshotBuilderInput, SnapshotBuilderResult.
## Invariants
Pure and `vscode`-free; patches only on anchor identity/version match; forwards language on full snapshots.