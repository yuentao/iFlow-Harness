# test/panel-qq-main.test.ts

## Responsibility
Covers QQ main-session injection: `injectQqMainTurn`, turn-start hooks, question forwarding, report capture and super-report prompt overrides.

## Coupled files
`src/panel/panel.ts` — ChatPanel under test (`injectQqMainTurn`, `userQuestionsFromAgent`, `captureQqReportTurnText`).
`test/vscode-stub.ts` — config and workspace stubs.

## Contract
Stub `sendPrompt` records `InjectCall`s; `fakeSendPrompt` simulates start/reject; helpers `seedAnchor`, `child`, `streamChunk` build fixtures; `buildSuperReportPrompt` is exercised.

## Invariants
Temp storage dirs live under `os.tmpdir()`; assertions read `p.store.getState().blocks`, `p.pendingSuperReportPrompts` and `complete` mock calls.
