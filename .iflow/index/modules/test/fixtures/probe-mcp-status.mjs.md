## Responsibility
E2E probe for `_iflow/mcp/status` in the vendored CLI.
## Coupled files
`vendor/iflow-cli/bundle/entry.js`
## Contract
Calls `session/new` then `_iflow/mcp/status`. Expects `{available:true, discoveryState, servers}`. `IFLOW_MCP_STATUS=0` expects `{available:false, reason:disabled}`.
## Invariants
Uses hardcoded macOS paths. No prompt is sent. Hard timeout is 60s.