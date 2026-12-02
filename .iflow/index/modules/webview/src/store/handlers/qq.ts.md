## Responsibility
Handles QQ remote-task messages for settings, status, takeover, pending users, login QR and managed status.

## Coupled files
Uses `HostMessageHandler` from `webview/src/store/handlers/context.ts`.

## Contract
`handleQqMessage` claims QQ message types, replaces store fields, and returns false otherwise.

## Invariants
QQ channels bypass snapshot/blockPatch; host pushes replace the corresponding store fields.