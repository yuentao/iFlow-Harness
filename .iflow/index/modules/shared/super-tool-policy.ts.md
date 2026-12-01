## Responsibility
归一化子会话工具与 MCP 白名单，构造 settings 和进程级 MCP 过滤名。

## Coupled files
无直接运行时文件依赖；仅引用 SessionSettings 类型。

## Contract
导出 normalizeAllowlist、buildChildSessionSettings、effectiveMcpServerNames 及 ForTrust 变体。

## Invariants
两个白名单都空时返回 undefined；MCP 过滤走进程级参数；白名单 trim、去空串、去重并保持首次顺序。