## Responsibility
覆盖 QQ Bot 适配器：事件归一、请求构建、WebSocket 鉴权心跳、重连恢复与发送限流。

## Coupled files
未在输入中确认

## Contract
`normalizeQqBotEvent` 解析入站；`buildSendPrivateMsg`/`buildSendGroupMsg` 带序号与回复；适配器处理 identify/heartbeat/resume 帧。

## Invariants
假 socket 与假 transport 驱动测试。HTTP 错误进入健康详情。并发发送串行化。
