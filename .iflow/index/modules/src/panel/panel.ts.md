## Responsibility
VS Code 聊天面板宿主控制器，提供 `ChatPanel`、主会话工具设置及记忆维护锁与空闲判定辅助函数。

## Coupled files
加载 `webview/dist/index.html`；与 `src/panel/panel-routes.ts`、`src/panel/checkpoint-service.ts` 等协作。

## Contract
导出 `ChatPanel`、`PanelServices`、`DisposedError`、`mainSessionSettings`、记忆维护锁函数及主会话工具常量。

## Invariants
节选截断未展示全部方法实现；主会话模式固定 `smart`，记忆维护锁 TTL 为 30 分钟。