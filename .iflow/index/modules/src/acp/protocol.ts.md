## Responsibility
Defines ACP protocol request, response, capability, session, and tool-call types.
## Coupled files
src/acp/mcp-broker.ts
## Contract
Exports AcpMethods, capability/session/prompt types, MCP server types, session updates.
## Invariants
MCP server types distinguish stdio from remote HTTP, SSE, and streamable HTTP.