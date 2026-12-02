## Responsibility
子会话工具与 MCP 白名单的纯逻辑：归一化、构造 `SessionSettings`、计算 MCP 服务器名交集。

## Coupled files
`src/acp/protocol.ts`

## Contract
导出 `normalizeAllowlist`、`buildChildSessionSettings`、`effectiveMcpServerNames`、`buildChildSessionSettingsForTrust`、`effectiveMcpServerNamesForTrust`。

## Invariants
两个白名单都空时构造结果与 MCP 名均为 `undefined`，保持既有请求形状。MCP 过滤走进程级 `--allowed-mcp-server-names`，不进 `SessionSettings`。白名单元素先 trim、去空串、去重。