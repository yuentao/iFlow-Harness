## Responsibility
E2E probe verifying `_iflow/agent/cancel` is wired in the vendored CLI: unknown agent returns `not_found`, real subagent is cancelled mid-flight.

## Coupled files
`vendor/iflow-cli/bundle/entry.js`

## Contract
Spawns the ACP entry with `--experimental-acp --stream`. Sends `session/new`, `_iflow/agent/cancel`, `session/prompt`. Exits non-zero on expectation mismatch.

## Invariants
Uses `node:child_process` and `node:readline`. Hardcodes `J:\git\iflow-harness` as cwd and entry path. Sets `IFLOW_HARNESS=1`. Answers `session/request_permission`, `_iflow/user/questions`, `_iflow/plan/exit`.
