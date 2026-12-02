## Responsibility
Tests the near-limit context warning toast emitted by `ChatPanel` and the action it exposes to the user.

## Coupled files
`src/panel/panel.ts`, `test/vscode-stub.ts`.

## Contract
A warning toast with message `上下文接近上限，建议压缩` and an `action.actionId` is emitted; dismissal is observed through a spy.

## Invariants
Occupancy is supplied via `store.getUsageContext()`; `handleWebviewMessage` drives the warning path.
