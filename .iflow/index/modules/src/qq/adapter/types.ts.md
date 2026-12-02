## Responsibility
Platform-neutral ports for the QQ channel: transport-only types with no `vscode` import, fixing the contract the bridge/service layers program against.

## Coupled files
No imports in the outline; the `src/qq/adapter/` layer converts wire payloads into these shapes and back.

## Contract
Exports `ChatType`, `InboundAttachment`, `InboundMessage`, `OutboundMessage`, `SendResult`, `ChannelHealth`, `ChannelAdapter`.

## Invariants
Attachment `url` and `fileId` are optional. `chatId` is always a decimal string. Timestamps are epoch milliseconds normalized on ingest.