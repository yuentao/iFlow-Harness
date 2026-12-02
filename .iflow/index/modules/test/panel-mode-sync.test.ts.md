# test/panel-mode-sync.test.ts

## Responsibility
Checks agent-mode synchronization between panel and client, including `handleRemovedPlanExit` state updates and ordering of mode/cancel calls.

## Coupled files
`src/panel/panel.ts` — ChatPanel under test.
`test/vscode-stub.ts` — `setConfigOverrides`.

## Contract
Fake `FakeClient` with `setMode` / `cancel` spies, `makeContext` / `makeWatchers` helpers, and direct calls into `handleRemovedPlanExit` and `handleWebviewMessage`.

## Invariants
`order` array records client call sequencing; state is asserted through `p.store.getState()`.
