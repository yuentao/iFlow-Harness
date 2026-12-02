## Responsibility
Tests `diagnoseMcpServer`: maps `errorKind` buckets and context-token load to severity, action and hint.

## Coupled files
`shared/mcp-diagnosis.ts`

## Contract
Imports `diagnoseMcpServer`, `MCP_CONTEXT_HINT`, `MCP_CONTEXT_TOKENS_WARN`, `MCP_SCHEMA_OMITTED_HINT` from `shared/mcp-diagnosis`. Exercises kinds `spawn_failed`, `timeout`, `protocol_error`, `network_error`, `unknown` and a custom bucket.

## Invariants
`spawn_failed` or a bare spawn `ENOENT` yields `action: "edit"`; timeout and network errors yield `"refresh"`. Unknown or custom kinds keep the raw error and set `hint` to null. Context tokens at `MCP_CONTEXT_TOKENS_WARN` trip the warning.
