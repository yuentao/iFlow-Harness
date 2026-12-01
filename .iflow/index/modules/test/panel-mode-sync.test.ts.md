## Responsibility
Tests ChatPanel mode synchronization, removed plan exit handling, and client `setMode`/`cancel` calls.
## Coupled files
`src/panel/panel.js`, `test/vscode-stub.js`
## Contract
Builds fake `PanelServices`; calls `handleRemovedPlanExit`; inspects store state and call order.
## Invariants
Uses temp storage dir; mocked watchers; mode changes preserve expected order.