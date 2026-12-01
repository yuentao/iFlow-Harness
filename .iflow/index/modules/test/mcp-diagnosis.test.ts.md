# test/mcp-diagnosis.test.ts

## Responsibility
Pins `diagnoseMcpServer` advice for each `errorKind` bucket and for context-size warnings on connected servers.

## Coupled files
`shared/mcp-diagnosis.ts` exports `diagnoseMcpServer`, `MCP_CONTEXT_TOKENS_WARN` and the context hints.

## Contract
spawn_failed → edit; timeout and network_error → refresh; protocol_error → edit; unknown keeps raw error, hint null.

## Invariants
Unclassified spawn ENOENT still earns command advice. Custom kinds are never guessed into a specific hint.