## Responsibility
QQ 机器人设置页的 webview 挂载：吃 `qqSettings` 快照、显示连接状态与待审核用户，普通改动走 `qqSettingsPatch`。

## Coupled files
`webview/src/store`、`webview/src/components/SettingsModal`、`shared/messages`

## Contract
jsdom 环境仅 mock `acquireVsCodeApi`；使用 `useChat`、`SettingsModal`、`pickQqSettingsUi`、`initialSessionState`。

## Invariants
凭据只由扫码写入，页面上没有凭据输入框。`qqSettings`/`qqStatus`/`qqPendingUsers` 三条消息不被快照覆盖。