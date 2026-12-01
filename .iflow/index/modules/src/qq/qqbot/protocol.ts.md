## Responsibility
QQBot OpenAPI 协议层：access token 请求与解析、事件归一为 InboundMessage、发送与富媒体上传请求构造。

## Coupled files

## Contract
导出 QQBOT_ACCESS_TOKEN_ENDPOINT、QQBOT_OPENAPI_BASE、DEFAULT_QQBOT_GATEWAY_URL、cleanQqBotContent、normalizeQqBotEvent、buildAuthHeaders、buildAccessTokenRequest、parseAccessTokenResponse、buildSendPrivateMsg、buildSendGroupMsg、buildUploadRequest、parseUploadResponse、guessQqBotContentType、buildSendWithFileInfo。

## Invariants
normalizeQqBotEvent 只返回 InboundMessage 或 null。附件 content_type 以 image/ 开头判为 image，其余为 file。上传边界固定 ----iflow-qqbot-upload-boundary。