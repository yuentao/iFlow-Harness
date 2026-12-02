## Responsibility
覆盖输入区在飞反馈态：文件暂存、@搜索、@文件夹解析、模型/思考/模式切换、停止生成。

## Coupled files
`webview/src/components/Composer`, `webview/src/store`, `webview/src/i18n`, `webview/src/components/ui`, `test/helpers/store-mock`, `shared/messages`。

## Contract
mock store 暴露 pending 与 beginPending；用 paste 事件与宿主回包消息驱动各分支。

## Invariants
在飞时按钮显示 Loader2 并禁用；回包或回 idle 后恢复；停止显示「正在停止…」。