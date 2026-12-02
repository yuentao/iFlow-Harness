## Responsibility
Exercises ChatPanel OS notification delivery, the in-IDE fallback, permission requests and sound posting.

## Coupled files
`../src/panel/panel.js`, `../src/acp/protocol.js`, `./vscode-stub.js`.

## Contract
Helpers `makeContext`, `makeWatchers`, `flushToastDelivery`, `toolUpdate`; `setConfigOverrides` from the vscode stub; `osNotify` hook toggles the native toast transport.

## Invariants
A non-firing native transport falls back to `showInformationMessage`; pending approvals expire after `APPROVAL_TIMEOUT_MS` of 5 minutes.
