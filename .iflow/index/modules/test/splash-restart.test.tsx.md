## Responsibility
锁定启动页「重启内核」按钮：30s 耐心阈值与 `connectEpoch` 变化后的重新计时。

## Coupled files
- webview/src/App.tsx
- webview/src/store.ts
- webview/src/i18n.ts
- shared/messages.ts

## Contract
点击按钮经 store 的 `send` 发送 restartCli；epoch 更新后秒数与耐心提示重置。

## Invariants
`status === "connecting"` 时只渲染启动页；store 与 i18n 由 `vi.mock` 替身提供。