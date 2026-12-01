## Responsibility
Resolves iFlow settings, MCP server scopes, OAuth creds, and ACP session paths.
## Coupled files
src/acp/jsonrpc.ts; src/memory/files.ts
## Contract
Exports settings/session path helpers, readMcpServers, mcpScopeOf, retireStaleOAuthCreds.
## Invariants
IFLOW_HOME overrides default home for settings path.