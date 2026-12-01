## Responsibility
ACP 使用的 JSON-RPC peer 与 NDJSON 解析器，提供请求/通知处理、错误分类和 wire tap。
## Coupled files
src/acp/client.ts, src/acp/complete.ts
## Contract
导出 JsonRpcPeer、NdjsonParser、JsonRpcErrorCode、errorMessage 及 isContextOverflowError 等错误判定。
## Invariants
请求 id 递增；pending 请求按 id 结算；NDJSON 帧按换行切分；错误 banner 截断到 600 字符。