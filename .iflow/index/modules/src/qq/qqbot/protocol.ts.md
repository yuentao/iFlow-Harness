## Responsibility
官方 QQBot OpenAPI 的请求构造与响应解析纯函数集合。覆盖访问令牌、私聊/群聊发送、附件上传与富媒体消息体构造。

## Coupled files
`src/qq/qqbot/protocol-client.ts`
`src/qq/qqbot/ws-transport.ts`
`src/qq/service.ts`

## Contract
导出端点常量 `QQBOT_ACCESS_TOKEN_ENDPOINT`、`QQBOT_OPENAPI_BASE`、`DEFAULT_QQBOT_GATEWAY_URL`、`QQBOT_UPLOAD_ENDPOINT`。导出 `cleanQqBotContent`、`normalizeQqBotEvent`、`buildAuthHeaders`、`buildAccessTokenRequest`、`parseAccessTokenResponse`、`describeAccessTokenFailure`、`buildSendPrivateMsg`、`buildSendGroupMsg`、`buildUploadRequest`、`parseUploadResponse`、`guessQqBotContentType`、`buildSendWithFileInfo`。

## Invariants
本模块只做纯转换，不发起 IO。附件类型按 `content_type` 前缀判定 image 或 file。图片消息类型为 2，文件消息类型为 3。
