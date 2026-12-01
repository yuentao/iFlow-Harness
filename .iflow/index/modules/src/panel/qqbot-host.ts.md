## Responsibility
QQ Bot 托管状态、二维码登录消息、凭据存储与通道分发适配。

## Coupled files
无直接文件耦合记录。

## Contract
导出 `toManagedStatusMessage`、`createQqChannelDispatch`、`createQqBotBindRuntime`、`renderQrPng` 等。

## Invariants
凭据键为 `iflow.qq.app-id` 与 `iflow.qq.user-openid`；二维码消息需脱敏。