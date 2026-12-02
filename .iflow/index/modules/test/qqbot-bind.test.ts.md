## Responsibility
`QqBotBindSession` 扫码绑定测试：覆盖二维码渲染、TTL、成功凭据归一、失败回调、取消与并发渲染。
## Coupled files
`../src/qq/qqbot/bind.js`、`../shared/messages.js`；依赖 vitest。
## Contract
通过 `QqBotBindDeps.startQrConnect` 注入回调与选项，验证 `onQr`、`onProgress`、`onSuccess`、`onFailure`。
## Invariants
仅接受合法 PNG data URL；`displayQrCodeToConsole` 为 false；`source` 透传；过期时间由 `now`/`ttlMs` 决定。