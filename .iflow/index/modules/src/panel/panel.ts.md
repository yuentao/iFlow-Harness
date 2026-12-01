## Responsibility
ChatPanel 主实现：Webview 生命周期、会话/审批/模型/记忆/QQ 等宿主编排。
## Coupled files
src/panel/attachments.ts、src/panel/checkpoint-service.ts、src/panel/panel-routes.ts、src/panel/qq-host.ts。
## Contract
导出 mainSessionSettings、stripFileMentions、ChatPanel 及 MAIN_SESSION_* 常量。
## Invariants
ChatPanel 保持既有 webview 消息契约；checkpoint 逻辑委托给 src/panel/checkpoint-service.ts。