## Responsibility
锁住主会话 `session/new` 与 `session/load` 必须携带 `settings.allowed_tools` 与 `settings.disallowed_tools` 两道门控。

## Coupled files
`src/panel/panel.ts`、`src/panel/session-restore.ts`、`src/acp/models-query.js`、`test/vscode-stub.js`

## Contract
断言 `MAIN_SESSION_ALLOWED_TOOLS`、`MAIN_SESSION_DISALLOWED_TOOLS`、`mainSessionSettings` 取值；静态扫描 `client.newSession` / `client.loadSession` 调用参数。

## Invariants
任何 MCP 工具名都不进清单也不进 `src`；子会话刻意不带 settings，该断言在 test/super-agent-manager.test.ts。