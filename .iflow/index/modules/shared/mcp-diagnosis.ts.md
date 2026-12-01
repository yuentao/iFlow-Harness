## Responsibility
按错误类型与上下文占用给出 MCP 服务器诊断建议。

## Coupled files
摘录中未见 import。

## Contract
导出 diagnoseMcpServer、MCP_CONTEXT_TOKENS_WARN=8000、MCP_CONTEXT_HINT、MCP_SCHEMA_OMITTED_HINT。

## Invariants
严重度仅 ok/warn/error；上下文 token 超过 8000 触发 warn 提示。