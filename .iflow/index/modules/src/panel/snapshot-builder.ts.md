## Responsibility
Pure assembly of WebView `snapshot` or `blockPatch` messages from `SessionState`.
## Coupled files
shared/messages.js
## Contract
Exports `buildSnapshotMessage`, `SnapshotBuilderInput`, and `SnapshotBuilderResult`; returns snapshot or patch.
## Invariants
Module is pure: no `vscode` imports and no mutable state; payload shape must stay byte-exact.