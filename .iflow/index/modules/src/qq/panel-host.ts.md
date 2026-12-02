## Responsibility
QQ host adapter mapping the `QqServiceHost` contract onto injected ports: dispatch, wait, cancel, merge and delivery orchestration only.

## Coupled files
Imports `../../shared/qq-task.js`, `../panel/super-agent.js` and local `./service.js`, `./wiring.js`, `./translate.js`, `./pending-users.js`.

## Contract
Exports `createQqServiceHost`, `stopReasonForSuperStatus`, `QqSettleTimeoutError`, `QqHostPorts`, `QQ_DEFAULT_SETTLE_TIMEOUT_MS`, `QQ_MISSING_SUMMARY_TEXT`.

## Invariants
Missing summaries return the placeholder text. Settle timeout raises `QqSettleTimeoutError`. Spawn failures propagate unchanged. No logging, no disk, no `vscode`.