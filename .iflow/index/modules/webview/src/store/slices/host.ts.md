## Responsibility
Transport/dispatcher slice type for the store: `send` debounce and `applyHostMessage` ingress dispatcher.

## Coupled files
`shared/messages`

## Contract
Exports `HostSlice` interface with `applyHostMessage(msg: HostToWebview)` and `send(msg: WebviewToHost)`.

## Invariants
Both members stay implemented in the root store, closing over the resolved `vscode` host API and the ordered handler chain.
