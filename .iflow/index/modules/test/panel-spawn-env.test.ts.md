## Responsibility
验证主会话与子会话 CLI spawn 的 env 与 argv 门控：`IFLOW_SUPER_TOOL`、MCP 服务器 allowlist、coldstart 窗口注入。

## Coupled files
`test/mock-acp-agent.mjs`、`test/fixtures/fake-mcp-server.mjs`、`src/panel/panel.ts`、`src/acp/cli-locator.js`、`prompts/index.js`

## Contract
mock agent 把 `process.env` 写成 JSON（`ACP_MOCK_ENV_DUMP`）；断言 `MCP_SERVER_ALLOWLIST_FLAG` 与 sentinel 的 argv 内容。

## Invariants
子会话不继承 `IFLOW_SUPER_TOOL`；只有主会话拿到派发能力。