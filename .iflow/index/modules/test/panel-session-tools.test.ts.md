## Responsibility
锁定主会话 `session/new` 与 `session/load` 必须携带 `allowed_tools` 白名单和 `disallowed_tools` 第二层门控。
## Coupled files
使用 `src/panel/panel.ts` 的 ChatPanel 与 `test/vscode-stub.js`；扫描 `src/panel/session-restore.ts` 的会话调用。
## Contract
断言主会话仅注册 5 个内置工具，MCP 服务器在 CLI 进程层移除；子会话不带 settings。
## Invariants
MCP 工具名不进入测试或 `src`；`multi_edit` 仅声明未注册；`grep`/`ls` 不是 CLI 注册名。