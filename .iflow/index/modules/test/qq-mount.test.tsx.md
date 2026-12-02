## Responsibility
验证 QQ 机器人设置页在 webview 中的挂载、快照消费与连接状态/待审核列表展示。

## Coupled files
`webview/src/store`、`webview/src/components/SettingsModal`、`shared/messages`。

## Contract
mock `acquireVsCodeApi`；处理 `qqSettings`、`qqSettingsPatch`、`qqStatus`、`qqPendingUsers` 与快照消息。

## Invariants
设置弹窗显示 QQ 页签；普通改动走 `qqSettingsPatch`；凭据仅由扫码写入，页面无输入框；store 消息不被快照覆盖。