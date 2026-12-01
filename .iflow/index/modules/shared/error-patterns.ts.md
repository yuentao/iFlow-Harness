## Responsibility
提供网关错误文本的单一正则来源，覆盖上下文溢出与限流。

## Coupled files
`src/acp/jsonrpc.ts` 与 `shared/error-advice.ts` 消费这些正则。

## Contract
导出 `CONTEXT_OVERFLOW_RE` 与 `RATE_LIMIT_RE`；均为大小写不敏感 `RegExp`。

## Invariants
无导入，纯 `RegExp` 构造，可同时用于宿主与 webview bundle。