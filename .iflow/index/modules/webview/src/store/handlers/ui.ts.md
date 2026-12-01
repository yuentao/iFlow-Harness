## Responsibility
处理 UI 效果消息：主题与 aurora 强度、声音提示、/init 运行标志。

## Coupled files
- webview/src/store/runtime.ts
- webview/src/store/handlers/context.ts

## Contract
导出 handleUiMessage；initIndexProgress 仅在 active && running && !skipped 时置 initIndexRunning。

## Invariants
失败或跳过状态立即解锁；theme 设置 editorTheme 与 --aurora-opacity；playSound 调用 playCue。