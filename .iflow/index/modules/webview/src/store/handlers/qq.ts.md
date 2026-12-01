## Responsibility
Handles QQ remote-task host messages for the webview store.

## Coupled files
webview/src/store/handlers/context.ts.

## Contract
Exports handleQqMessage. Handles QQ settings, status, takeover, pending users, login QR, managed status.

## Invariants
Channels avoid snapshot and blockPatch. Messages replace fields. Takeover state is host-authoritative and memory-only.