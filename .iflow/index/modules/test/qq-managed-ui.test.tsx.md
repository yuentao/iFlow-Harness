## Responsibility
在 jsdom 挂载真实 store 与 SettingsModal，验证 QQ 扫码登录的 UI 接线。

## Coupled files

## Contract
`qqLoginQr`/`qqManagedStatus` 回执被 store 收下且不被快照覆盖；按钮 post 正确消息；二维码过 `isQrDataUrl` 才渲染 `<img>`。

## Invariants