## Responsibility
QQ remote task settings snapshot slice, independent of `state` transcript and session metadata.

## Coupled files
`shared/messages`
`webview/src/store/types.ts`

## Contract
Exports `QqSlice` and `createQqSlice`. Fields: `qqSettings`, `qqStatus`, `remoteTakeover`, `qqPendingUsers`, `qqLoginQr`, `qqManagedStatus`.

## Invariants
`qqSettings` defaults from `pickQqSettingsUi({}, { hasAppSecret: false })`. `snapshot`/`blockPatch` never overwrite `qqSettings`.
