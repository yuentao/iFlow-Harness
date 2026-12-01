## Responsibility
QQ remote task settings, connection status, takeover, pending users, login QR, and managed status.

## Coupled files

## Contract
Exports `QqSlice` and `createQqSlice`. Initial `qqSettings` uses `pickQqSettingsUi({}, { hasAppSecret: false })`.

## Invariants
QQ settings snapshot is independent of `state`. `snapshot`/`blockPatch` never overwrite it.