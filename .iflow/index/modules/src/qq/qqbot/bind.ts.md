## Responsibility
官方 QQBot 扫码绑定会话；本地渲染二维码并归一凭据。
## Coupled files
src/qq/qqbot/protocol-client.ts（结构兼容 QqBotQrProtocol）。
## Contract
导出 QqBotBindSession、QqBotCredentials、QrProgressPhase、QrSessionCallbacks、QqBotQrProtocolLike、QqBotBindDeps。
## Invariants
appSecret 仅经 onSuccess 传出，不写字段、不进日志；失败文案脱敏；缺 appId/appSecret 即失败；不 import vscode 或 SDK。