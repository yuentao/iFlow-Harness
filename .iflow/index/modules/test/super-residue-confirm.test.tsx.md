## Responsibility
覆盖残留清空确认框的 webview 闭环：收消息、弹框、确认/取消单次回传。

## Coupled files
webview/src/store, webview/src/components/SuperResidueConfirmDialog

## Contract
收到 superResidueConfirm 后展示 ConfirmDialog；确认或取消回传 respondSuperResidueConfirm。

## Invariants
webview 不改写、不重新翻译 host 下发文案；回传只发生一次并关闭弹框。