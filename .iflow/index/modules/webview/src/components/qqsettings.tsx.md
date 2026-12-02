# webview/src/components/QqSettings.tsx

## Responsibility
QQ 设置面板：配置远程策略、结果详情、允许列表与官方机器人扫码接入状态。

## Coupled files
- `webview/src/i18n.ts`
- `shared/messages.ts`

## Contract
- 导出 `QqSettings({ ... })` 与类型 `QqRemotePolicy`、`QqResultDetail`、`QqLoginQr`、`QqManagedStatus`、`QrAction`、`QqSettingsValue`、`QqSettingsProps`。
- 派生自 `QqSettingsUi`、`HostToWebview` 的 `qqLoginQr` / `qqManagedStatus` 消息。

## Invariants
