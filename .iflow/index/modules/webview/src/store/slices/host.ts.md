## Responsibility
Transport/dispatcher contract for the root store: outgoing `send` and incoming `applyHostMessage`.
## Coupled files
Types from `shared/messages`; implemented by the root store.
## Contract
Exports `HostSlice` with `applyHostMessage: (msg: HostToWebview) => void` and `send: (msg: WebviewToHost) => void`.
## Invariants
`send` debounces outgoing messages. `applyHostMessage` is the single ingress dispatcher.