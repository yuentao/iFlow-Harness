## Responsibility
回归测试：主会话 session/new 与 session/load 必须携带 allowed_tools 和 disallowed_tools 门控。
## Coupled files
src/panel/panel.js, src/acp/models-query.js, test/vscode-stub.js, shared/messages.js
## Contract
覆盖 MAIN_SESSION_ALLOWED_TOOLS、MAIN_SESSION_DISALLOWED_TOOLS、mainSessionSettings；检查源码调用参数。
## Invariants
白名单只含派发与交互工具；MCP 服务器在主会话 CLI 层整体移除；子会话不带 settings。