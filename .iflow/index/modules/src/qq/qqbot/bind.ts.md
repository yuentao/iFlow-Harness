## Responsibility
官方 QQBot 扫码绑定会话：注入式启动扫码、校验并归一凭据、驱动阶段回调；不 import vscode 与 SDK。

## Coupled files
- `src/qq/qqbot/protocol-client.ts` — QqBotQrProtocolLike 结构兼容其 QqBotQrProtocol。

## Contract
导出 QqBotCredentials、QrProgressPhase、QrSessionCallbacks、QqBotQrProtocolLike、QqBotBindDeps、QqBotBindSession。

## Invariants
appSecret 只经 onSuccess 传出，不入字段不入日志。失败文案经 sanitizeFailure 脱敏。缺 appId 或 appSecret 一律按失败处理。