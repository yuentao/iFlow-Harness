## Responsibility
主 ChatPanel 宿主控制器。负责会话、模型、记忆维护、webview 消息与面板服务。

## Coupled files
- src/panel/checkpoint-service.ts
- src/panel/panel-routes.ts
- src/panel/qq-host.ts

## Contract
导出 ChatPanel、MAIN_SESSION_MODE、mainSessionSettings、stripFileMentions 与 PanelServices。

## Invariants
面板拆分保持既有 webview 消息 switch 与扩展入口契约。CheckpointService 不反向依赖 ChatPanel 模块。