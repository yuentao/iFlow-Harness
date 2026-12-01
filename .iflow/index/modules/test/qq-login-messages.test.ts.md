# test/qq-login-messages.test.ts

## Responsibility
验证 QQ 登录消息类型的方向归属，以及 `isQrDataUrl` 的 PNG base64 数据 URL 安全护栏。

## Coupled files
- `shared/messages.ts`：导入 `isQrDataUrl`、`QR_DATA_URL_PREFIX` 与消息类型。
- `vitest.config.ts`：测试运行配置。

## Contract
导出 7 个类型级断言（如 `AssertQrLoginQrOnHost`）；用 `describe`/`it` 断言 `isQrDataUrl` 正反例。

## Invariants
`qqLoginQr`、`qqManagedStatus` 仅属 `HostToWebview`；`qqManagedSetup` 仅属 `WebviewToHost`；QR 仅接受 PNG base64。
