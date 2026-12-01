## Responsibility
ACP 协议类型与 AcpMethods 常量，覆盖初始化、会话、提示、工具调用、权限、文件读写与 MCP 状态。
## Coupled files
src/acp/client.ts, src/acp/mcp-broker.ts
## Contract
导出 AcpMethods 及 Initialize/NewSession/Prompt/SessionUpdate/RequestPermission/McpStatus 等接口与联合类型。
## Invariants
协议版本为 ACP v1；McpServer 为 stdio 或 remote 联合；SessionUpdate 为判别联合。