## Responsibility
回归测试：主会话与子会话的 CLI spawn env 门控及 MCP allowlist argv。
## Coupled files
src/panel/panel.js, src/acp/cli-locator.js, test/mock-acp-agent.mjs, test/fixtures/fake-mcp-server.mjs
## Contract
覆盖 createSuperClient、MCP_SERVER_ALLOWLIST_FLAG、IFLOW_SUPER_TOOL；用 mock ACP agent 导出真实 env 与 argv。
## Invariants
子会话不得继承 IFLOW_SUPER_TOOL；主会话注入 allowlist；子会话按配置移除 MCP 服务器。