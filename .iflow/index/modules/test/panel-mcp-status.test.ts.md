# test/panel-mcp-status.test.ts

## Responsibility
Pins `ChatPanel.sendMcpStatus()` synthesis: merges CLI report with broker statuses, token counts, connecting state and preserved errorKind.

## Coupled files
`src/panel/panel.ts` — ChatPanel prototype under test.
`src/acp/protocol.ts` — `McpStatusReport`, `McpToolView`.
`src/acp/mcp-broker.ts` — `McpBrokerStatus`.
`shared/messages.ts` — `McpStatusUi`.

## Contract
`harness()` builds an `Object.create(ChatPanel.prototype)` internals stub with fake `client`, `mcpBroker`, `store`, `postToWebview`; helpers `cliView`, `report`, `declaredTool` shape inputs.

## Invariants
No real VS Code host is used; `lastStatus()` reads the last posted message and assertions await `setImmediate` flushes.
