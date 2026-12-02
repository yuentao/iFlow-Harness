## Responsibility
Orders and exports the host-message handler list for the store dispatcher.

## Coupled files
Imports `./context`, `./qq`, `./session`, `./settings`, `./super`, `./toast`, and `./ui`.

## Contract
`hostMessageHandlers` lists session, super, qq, settings, ui, then toast handlers.

## Invariants
Order mirrors the original `applyHostMessage` if-chain; message types are disjoint.