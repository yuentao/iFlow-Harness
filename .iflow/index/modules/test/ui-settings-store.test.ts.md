## Responsibility
真实 store 下的外观预设覆盖：CSS 变量应用与 `setHostSettings` 消息发送。

## Coupled files
- `webview/src/store.ts`
- `shared/messages.ts`

## Contract
在 jsdom 中桩掉 `acquireVsCodeApi().postMessage`，动态导入 `useChat`，用完整 `HostSettingsUi` 基线调用设置更新，检查 `document.documentElement.style` 与发送记录。

## Invariants
不复用 `SettingsModal` 的 store mock，因此验证的是真实 store 路径而非 UI 传值。