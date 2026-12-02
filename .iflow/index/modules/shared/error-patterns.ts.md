## Responsibility
共享的网关错误文本正则单一来源：`CONTEXT_OVERFLOW_RE`（上下文溢出）与 `RATE_LIMIT_RE`（限流）。无任何依赖。

## Coupled files
`src/acp/jsonrpc.ts`
`shared/error-advice.ts`

## Contract
导出 `CONTEXT_OVERFLOW_RE` 与 `RATE_LIMIT_RE`（均 `RegExp`，忽略大小写）。仅构造正则，无 import。

## Invariants
必须保持零 import 以同时供 host 与 webview bundle 使用。
`src/acp/jsonrpc.ts` 的措辞为权威版本，不得回退到本地副本。
