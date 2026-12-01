## Responsibility
QQBot 官方路线在面板侧的行为锚点：扫码成功后启动官方 service，stop 收干净，并钉住编排顺序。

## Coupled files
依赖 `src/panel/panel.js` 的 ChatPanel、`src/qq/qqbot/bind.js` 的 QqBotQrProtocolLike 与 QqBotCredentials、`src/qq/adapter/types.js`、`src/qq/config.js`、`shared/messages.js`。

## Contract
断言 qqLoginQr 消息与登录成功消息的先后顺序；校验 QQBOT_APP_ID_SECRET_KEY 与 QQBOT_USER_OPENID_SECRET_KEY 的凭据写入。

## Invariants
协议不联网、adapter 不建连、QR 用固定 PNG 帧；全程注入，等待 qqStarting 与 bind 落定后再断言。