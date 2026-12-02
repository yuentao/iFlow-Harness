## Responsibility
提供网关上下文溢出与限流错误匹配的统一正则表达式常量。

## Coupled files
被 src/acp/jsonrpc.ts 与 shared/error-advice.ts 共用。

## Contract
导出 CONTEXT_OVERFLOW_RE 与 RATE_LIMIT_RE 两个 RegExp。

## Invariants
纯正则构造且无任何导入，可安全打入 webview 包而不引入 Node util。