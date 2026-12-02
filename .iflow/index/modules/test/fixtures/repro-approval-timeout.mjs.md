## Responsibility
Repro for approval timeout when a permission response is delayed and cancelled.

## Coupled files
`dist/src/acp/client.js`, `dist/src/acp/cli-locator.js`; uses `node:path` and `node:url`.

## Contract
Run after build; `REPRO_DELAY_MS` sets response delay and `REPRO_WATCHDOG_MS` bounds the wait.

## Invariants
Permission handler returns cancelled after delay; watchdog reports whether `session/prompt` settles.