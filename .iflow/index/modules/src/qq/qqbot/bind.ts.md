## Responsibility
官方 QQBot 扫码绑定会话管理与凭据归一化，不直接依赖 vscode 或 SDK。

## Coupled files
shared/messages.ts（isQrDataUrl）、src/qq/qqbot/protocol-client.ts（QqBotQrProtocolLike）。

## Contract
导出 QqBotBindSession、QqBotBindDeps、QqBotQrProtocolLike、QqBotCredentials 等。

## Invariants
appSecret 不写入类字段或日志；onFailure 脱敏；缺 appId 或 appSecret 按失败处理。