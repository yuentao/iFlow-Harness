## Responsibility
网关错误文本模式的唯一来源，导出上下文溢出与限流正则。

## Coupled files
被 `src/acp/jsonrpc.ts` 与 `shared/error-advice.ts` 使用；无 import。

## Contract
导出 `CONTEXT_OVERFLOW_RE`、`RATE_LIMIT_RE`，均为不区分大小写 `RegExp`。

## Invariants
模块不引入 Node `util`，可在 webview bundle 复用。