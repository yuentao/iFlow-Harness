## Responsibility
覆盖 Composer 输入区反馈：暂存文件、@搜索、文件夹解析、模型/思考/模式切换与停止请求的进行中状态。

## Coupled files
webview/src/components/Composer、shared/messages、webview/src/components/ui。

## Contract
mock send/notify/beginPending；断言 pending chip、Loader2 禁用态与回包恢复。

## Invariants
进行中操作显示占位并禁用；回包后替换占位；停止态在 idle 后恢复。