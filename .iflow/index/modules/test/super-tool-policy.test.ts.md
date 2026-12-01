## Responsibility
覆盖 shared 白名单策略纯逻辑：归一化、子会话 settings、MCP 服务器名取交集。

## Coupled files
被测 shared 策略模块与 vitest；无宿主接线。

## Contract
验证 normalizeAllowlist、buildChildSessionSettings、effectiveMcpServerNames 的边界与输出形状。

## Invariants
空白名单不传 settings；绝不写 disallowed_tools；工具白名单先归一化；MCP 白名单只取交集。