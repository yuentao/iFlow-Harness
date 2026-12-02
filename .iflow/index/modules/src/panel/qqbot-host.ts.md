## Responsibility
QQ Bot 渠道宿主：凭证存取、适配器与分发构建、绑定运行时、二维码登录消息组装与渲染。

## Coupled files
`src/panel/super-agent-host.ts`、`src/panel/store.ts`、`shared/messages.ts`

## Contract
导出 `createQqChannelDispatch`、`deliverViaQqBotAdapter`、`createQqBotBindRuntime`、`storeQqBotCredentials`、`readQqBotCredentials`、`renderQrPng`、`toManagedStatusMessage` 与二维码消息构造器。

## Invariants
凭证键固定为 `iflow.qq.app-id` 与 `iflow.qq.user-openid`；WebView 消息类型为 `qqManagedStatus` 与 `qqLoginQr`。