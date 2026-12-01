## Responsibility
QQ 机器人通道：托管状态与二维码消息、凭据存取、适配器派发、绑定运行时。

## Coupled files
摘录未给出批次内其他文件的引用边；消息类型来自 HostToWebview。

## Contract
导出 toManagedStatusMessage、storeQqBotCredentials、readQqBotCredentials、createQqChannelDispatch、createQqBotBindRuntime、renderQrPng。

## Invariants
状态消息中托管 token 被 redact；二维码携带 expiresAt；密钥键为 iflow.qq.app-id 与 iflow.qq.user-openid。