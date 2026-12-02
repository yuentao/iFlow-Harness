## Responsibility
QQ remote-task settings snapshot and QQ runtime UI state in the chat store.
## Coupled files
Types from `shared/messages`; imports `webview/src/store/types.ts`; uses `zustand`.
## Contract
Exports `QqSlice` and `createQqSlice`; provides QQ settings, status, takeover, pending users, login QR, managed status.
## Invariants
`snapshot`/`blockPatch` never overwrite `qqSettings`. Defaults are normalized by `pickQqSettingsUi`.