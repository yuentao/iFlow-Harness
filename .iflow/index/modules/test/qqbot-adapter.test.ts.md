## Responsibility
验证 QQ Bot 适配器；事件归一化、HTTP 请求构建、WebSocket 鉴权/心跳/重连、发送与健康检查。
## Coupled files
大纲未列出导入路径。
## Contract
使用 FakeSocket/FakeTransport；覆盖私聊/群聊/文件发送；处理 HTTP 错误与重连。
## Invariants
测试位于 test/；覆盖 QqBotAdapter、normalizeQqBotEvent 与发送请求构建。