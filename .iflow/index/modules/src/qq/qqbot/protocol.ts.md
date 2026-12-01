## Responsibility
QQBot OpenAPI 协议构造与事件归一；生成鉴权、发送消息、上传富媒体请求。
## Coupled files
src/qq/qqbot/ws-transport.ts（transport 发送请求）。
## Contract
导出 normalizeQqBotEvent、cleanQqBotContent、buildAuthHeaders、buildAccessTokenRequest、parseAccessTokenResponse、buildSendPrivateMsg、buildSendGroupMsg、buildUploadRequest、buildSendWithFileInfo 及端点常量。
## Invariants
附件按 content_type 判定 image/file；内容清洗去除 mention markup；上传使用 multipart boundary；不直接发网络。