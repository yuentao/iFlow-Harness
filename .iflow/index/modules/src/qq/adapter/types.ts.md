## Responsibility
Platform-neutral port contract for the QQ channel: inbound/outbound message shapes, attachment frames, send results and health.

## Coupled files
`src/qq/adapter/`

## Contract
Exports `ChatType`, `InboundAttachment`, `InboundMessage`, `OutboundMessage`, `SendResult`, `ChannelHealth`, `ChannelAdapter`.

## Invariants
Transport-only module; never imports `vscode`; adapters convert wire payloads into these shapes and back.
