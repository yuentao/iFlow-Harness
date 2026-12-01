## Responsibility
AcpClient 与 mock ACP agent 的集成测试。

## Coupled files
摘要未确认可引用的其它仓库相对耦合路径。

## Contract
覆盖 `connect`、`newSession`、`prompt`、`mcpStatus` 与 `buildAcpCommand`。

## Invariants
测试 MCP 状态、沙箱逃逸提示、额外目录与会话 dump；afterEach 释放客户端。