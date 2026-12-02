## Responsibility
Probe whether ACP `session/new` and `session/load` can run concurrently on one CLI process.

## Coupled files
`vendor/iflow-cli/bundle/entry.js`; uses Node `child_process`, `readline` and `fs`.

## Contract
Run with `IFLOW_CLI_ENTRY=<entry>`; `IFLOW_PROBE_SKIP_PROMPT=1` skips the model call.

## Invariants
Serial baseline, concurrent phase, session integrity and crosstalk checks share one CLI process.