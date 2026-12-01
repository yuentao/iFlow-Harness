## Responsibility
Maps MCP server status and errors to severity, hint, and follow-up action.

## Coupled files
None confirmed from excerpt.

## Contract
Exports severity/result types, `MCP_CONTEXT_TOKENS_WARN`, hint constants, `diagnoseMcpServer`.

## Invariants
Pure, zero vscode dependency; unknown error kind falls back to raw error text; hints are Chinese source strings.