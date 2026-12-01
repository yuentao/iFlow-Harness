## Responsibility
Tests `ChatPanel.sendMcpStatus` merge of CLI report and MCP broker statuses into UI.
## Coupled files
`src/panel/panel.js`, `src/acp/protocol.js`, `src/acp/mcp-broker.js`, `shared/messages.js`
## Contract
Uses `ChatPanel.prototype` harness; posts `McpStatusUi`; covers null report, broker connecting state, and cached tools.
## Invariants
Preserves `errorKind`; refreshes on broker state changes; main CLI report may be empty with `blocked:true`.