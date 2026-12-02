## Responsibility
验证 shared/super-tool-policy 的白名单纯逻辑：归一化、子会话 settings 组装、MCP 服务器名取交集。

## Coupled files
`shared/super-tool-policy.ts`

## Contract
导入 `buildChildSessionSettings`、`effectiveMcpServerNames`、`normalizeAllowlist`；vitest describe/it/expect。

## Invariants
两个白名单都空时 `buildChildSessionSettings` 返回 undefined。绝不写 `disallowed_tools`。仅 MCP 白名单非空时返回空 settings。