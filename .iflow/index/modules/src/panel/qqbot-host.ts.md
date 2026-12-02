# src/panel/qqbot-host.ts

## Responsibility
提供 QQ Bot 凭据读写、渠道分发适配器与扫码绑定运行时的宿主辅助函数。

## Coupled files
节选未包含导入路径，待补充。

## Contract
导出 storeQqBotCredentials、readQqBotCredentials、createQqChannelDispatch、createQqBotBindRuntime 及 QR 消息函数。

## Invariants
凭据以 QQBOT_APP_ID_SECRET_KEY 与 QQBOT_USER_OPENID_SECRET_KEY 键写入读取。