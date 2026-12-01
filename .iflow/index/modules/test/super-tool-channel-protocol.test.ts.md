## Responsibility
Contract tests for super-agent-loader schema and message protocol.
## Coupled files
vendor/iflow-fork/bundle/super-agent-loader.cjs, shared/messages.js
## Contract
Checks loader tasks schema, validateToolParams, execute, and webview/host message types.
## Invariants
Schema requires tasks array; messages include superRetryWave, superRetryFailed and superResidue* types; loader via createRequire.