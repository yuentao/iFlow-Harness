## Responsibility
测试 `shared/super-tool-policy` 的工具/MCP 白名单纯逻辑。

## Coupled files

## Contract
覆盖 `normalizeAllowlist`、`buildChildSessionSettings`、`effectiveMcpServerNames`。

## Invariants
空白名单返回 `undefined`；不写 `disallowed_tools`；MCP 白名单取交集。