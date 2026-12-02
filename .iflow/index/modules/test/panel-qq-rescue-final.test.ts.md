# test/panel-qq-rescue-final.test.ts

## Responsibility
Regression suite stating that a late QQ main-session rescue is not a final round. The full report must still be delivered once child sessions finish.

## Coupled files
`src/panel/panel.js`. `src/qq/store.js` (QqTaskStore). `shared/super-agent.js` (SuperReport, SuperSessionUi). `test/vscode-stub.js` (setConfigOverrides).

## Contract
No exports; suite registers via describe/it. FakeManager, FakeQqService and child() build fixtures. readEvents parses events.ndjson under the temp qqRoot.

## Invariants
Rescue widens the prompt only; final still depends on pendingCount === 0. task_final_rescue_deferred records deferral, task_answer_delivered records each delivery with its source. Awaiter stays while children run.