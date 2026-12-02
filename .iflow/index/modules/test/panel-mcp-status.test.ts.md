## Responsibility
覆盖 ChatPanel.sendMcpStatus 的 MCP 状态合成，合并 CLI 报告与 broker 状态并刷新 Webview。

## Coupled files
`src/panel/panel.ts`、`src/acp/protocol.ts`、`src/acp/mcp-broker.ts`、`shared/messages.ts`

## Contract
CLI 报告为空 tools 且 blocked 时使用 broker 的工具与连接状态；断言 connecting、errorKind 与 refreshMcpStatusFromBroker。

## Invariants
McpStatusUi.servers 保留 CLI discoveryState；主会话 MCP 禁用时卡片仍展示子会话真实连接。