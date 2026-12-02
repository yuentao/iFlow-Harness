## Responsibility
Vitest suite for createQqServiceHost port wiring, task dispatch, settle timeout, discard and pending-user flows.

## Coupled files
src/qq/panel-host.js, src/qq/service.js, src/qq/pending-users.js, src/panel/super-agent.js, shared/qq-task.js

## Contract
No exports; uses fake QqHostPorts to exercise dispatchTask, settle waits, merge, deliver, unbind, discardTask and pending users.

## Invariants
Covers permission decisions, correlation capture, QQ_DEFAULT_SETTLE_TIMEOUT_MS, QQ_MISSING_SUMMARY_TEXT and QqSettleTimeoutError.