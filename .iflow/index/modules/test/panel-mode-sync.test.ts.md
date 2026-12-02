# test/panel-mode-sync.test.ts

## Responsibility
Vitest suite for ChatPanel session-mode sync. Drives handleRemovedPlanExit and asserts store state and block order afterwards.

## Coupled files
`src/panel/panel.js` (ChatPanel, PanelServices). `test/vscode-stub.js` (setConfigOverrides). Fixtures makeContext and makeWatchers live in this file.

## Contract
No exports; suite registers via describe/it. Reaches internals through a PanelInternals cast. MODES fixture supplies mode objects; FakeClient stubs setMode and cancel.

## Invariants
Each case builds a fresh ChatPanel over a temp storageDir with mocked watchers. flush() awaits queued panel work before state assertions.