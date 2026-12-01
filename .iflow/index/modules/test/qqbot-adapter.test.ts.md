## Responsibility
验证 QQ Bot WebSocket 适配器的鉴权、收发、重连与健康状态。
## Coupled files
无（片段未列导入路径）。
## Contract
使用 QqBotAdapter、FakeSocket、FakeTransport，断言 normalizeQqBotEvent 与发送请求构造。
## Invariants
心跳、重连/恢复、并发发送、错误重试、health detail 正确。