## Responsibility
测试主会话与子会话的 CLI spawn env 门控及 MCP server allowlist 参数。
## Coupled files
使用 `src/panel/panel.ts`、`src/acp/cli-locator.js` 与 `prompts/index.js` 的导出。
## Contract
通过真实 `test/mock-acp-agent.mjs` 转储 `process.env`，断言宿主实际交给子进程的环境与 argv。
## Invariants
`IFLOW_SUPER_TOOL=1` 只给主会话；子会话不得继承该键，避免再派子会话。