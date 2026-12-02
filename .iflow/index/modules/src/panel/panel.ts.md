## Responsibility
`ChatPanel` 主体：VSCode 侧边面板、会话/模型/权限/记忆/维护等宿主编排与 webview 消息入口。

## Coupled files
分域实现已拆至 `src/panel/panel-routes.ts`、`src/panel/checkpoint-service.ts`、`src/panel/qq-host.ts`、`src/panel/context-window-overrides.ts`、`src/panel/attachments.ts`。

## Contract
导出 `ChatPanel`、`mainSessionSettings`、`MAIN_SESSION_ALLOWED_TOOLS`、`MAIN_SESSION_MODE`、`stripFileMentions`、`buildMemoryMaintenanceDeps`、`DisposedError` 等。

## Invariants
`mainSessionSettings` 组装主会话 `SessionSettings`。webview 资源固定为 `webview/dist/index.html`。