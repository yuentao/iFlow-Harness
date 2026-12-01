## Responsibility
验证残留清空确认框的 webview 闭环：弹框、确认/取消回传一次并关闭。
## Coupled files
## Contract
收到 `superResidueConfirm` 后用 host 文案弹 ConfirmDialog；确认/取消发送一次 `respondSuperResidueConfirm` 并关闭。
## Invariants
webview 不改写、不重新翻译 host 下发字符串；`requestId` 原样回传。