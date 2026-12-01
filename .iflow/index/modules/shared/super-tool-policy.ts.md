## Responsibility
子会话工具与 MCP 白名单的纯逻辑；归一化并构造 `SessionSettings`。

## Coupled files
导入 `src/acp/protocol.js` 的 `SessionSettings` 类型。

## Contract
导出 `normalizeAllowlist`、`buildChildSessionSettings`、`effectiveMcpServerNames` 及 Trust 变体。

## Invariants
两白名单均空时返回 `undefined`；MCP 过滤走进程级参数；交集为空返回 `[]`。