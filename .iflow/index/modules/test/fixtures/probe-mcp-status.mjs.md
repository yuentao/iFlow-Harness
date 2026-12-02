## Responsibility
E2E probe that the patched vendored CLI answers _iflow/mcp/status with {available:true, discoveryState, servers} and honours IFLOW_MCP_STATUS=0.

## Coupled files
Spawns vendor/iflow-cli/bundle/entry.js with IFLOW_HARNESS=1 via node:child_process and node:readline.

## Contract
Sends initialize, session/new and _iflow/mcp/status. Sends no prompt, so no tokens or credentials are needed.

## Invariants
Default env must report available:true. IFLOW_MCP_STATUS=0 must answer {available:false, reason:"disabled"}. Hard timeout is 60s.
