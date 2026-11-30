## Responsibility
Settings, MCP server, OAuth, and ACP session path helpers.
## Coupled files
`src/acp/internal-completion.ts`; `src/acp/jsonrpc.ts`.
## Contract
Exports settings/session paths, MCP server reads/scopes, and stale OAuth cred retirement.
## Invariants
Uses `IFLOW_HOME` or `~/.iflow`; settings writes use rename.