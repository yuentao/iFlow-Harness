## Responsibility
锁定主会话 `session/new`、`session/load` 必须携带 settings 工具门控白名单与黑名单。

## Coupled files
- `src/panel/panel.ts`
- `src/acp/models-query.ts`
- `shared/messages.ts`
- `test/vscode-stub.ts`

## Contract
断言 MAIN_SESSION_ALLOWED_TOOLS、MAIN_SESSION_DISALLOWED_TOOLS、mainSessionSettings 生效，并扫描 panel.ts 与 session-restore.ts 源码中的 session 调用参数。

## Invariants
MCP 工具名不进本文件也不进 src；白名单只放派发与交互所需 5 个内置工具；子会话刻意不带 settings。
