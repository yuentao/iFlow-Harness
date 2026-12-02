## Responsibility
QQ 机器人适配器测试：覆盖事件归一化、访问令牌、私聊/群聊发送、富媒体上传、心跳/重连、重试与健康检查。
## Coupled files
`outline` 未给出导入路径；覆盖 `QqBotAdapter`、`normalizeQqBotEvent`、`buildAccessTokenRequest` 与发送构造函数。
## Contract
使用 `FakeSocket`/`FakeTransport` 校验 identify、heartbeat、resume、HTTP 发送体与并发发送顺序。
## Invariants
回复消息携带 `replyToMsgId` 与序号；HTTP 失败触发重试；关闭后心跳停止；`health()` 反映连接状态。