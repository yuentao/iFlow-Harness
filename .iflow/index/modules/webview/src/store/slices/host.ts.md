## Responsibility
Transport/dispatcher slice contract for host messages and outgoing WebView sends.

## Coupled files

## Contract
Exports `HostSlice` with `applyHostMessage` and `send`. Implementation stays in the root store.

## Invariants
`send` debounces sends. `applyHostMessage` is the single ingress dispatcher. Handlers close over `vscode` API.