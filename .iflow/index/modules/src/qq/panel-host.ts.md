## Responsibility
QQ host adapter orchestrating service-contract actions (dispatch, settle, cancel, merge, deliver) through injected ports; no `vscode` import.

## Coupled files
`src/qq/service.ts`, `src/qq/wiring.ts`, `src/qq/translate.ts`, `src/qq/pending-users.ts`, `src/panel/super-agent.ts`, `shared/qq-task.ts`

## Contract
Exports `createQqServiceHost`, `QqHostPorts`, `QqHostOptions`, `QqSettleTimeoutError`, `QQ_DEFAULT_SETTLE_TIMEOUT_MS`, `QQ_MISSING_SUMMARY_TEXT`, `stopReasonForSuperStatus`.

## Invariants
Missing summary yields `QQ_MISSING_SUMMARY_TEXT`, never invented content; settle timeout throws `QqSettleTimeoutError`; spawn failures propagate; no logging, no credentials.
