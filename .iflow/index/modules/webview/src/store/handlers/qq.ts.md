## Responsibility
Handles the QQ remote-task message domain: settings, status, takeover state, pending users, login QR and managed status.

## Coupled files
`webview/src/store/handlers/context.ts`
`webview/src/store/handlers/index.ts`

## Contract
`handleQqMessage: HostMessageHandler` claims `qqSettings`, `qqStatus`, `qqTakeoverState`, `qqPendingUsers`, `qqLoginQr`, `qqManagedStatus`; each is a plain replacement on an independent channel.

## Invariants
`qqTakeoverState` is host-authoritative memory state and never written into the snapshot. QR `dataUrl` validity is checked by `isQrDataUrl` in `QqSettings` before rendering.