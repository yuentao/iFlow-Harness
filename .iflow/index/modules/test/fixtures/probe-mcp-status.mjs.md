## Responsibility
E2E probe for the mcp-status-refactor Mod: verifies `_iflow/mcp/status` answers `{available:true, discoveryState, servers}` and that `IFLOW_MCP_STATUS=0` answers `{available:false, reason:"disabled"}`.

## Coupled files
`vendor/iflow-cli/bundle/entry.js`

## Contract
Spawns ACP entry with `--experimental-acp --stream`, sends `initialize`, `session/new`, `_iflow/mcp/status`. No prompt, no token spend.

## Invariants
Imports `node:child_process`, `node:readline`. Hardcodes `/Users/yuantao/dev/iFlow-Harness` paths. Sets `IFLOW_HARNESS=1`. Hard 60s timeout.
