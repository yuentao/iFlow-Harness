## Responsibility
网关错误文本正则的唯一来源，供 host 与 webview 共用。

## Coupled files
src/acp/jsonrpc.ts、shared/error-advice.ts。

## Contract
导出 CONTEXT_OVERFLOW_RE 与 RATE_LIMIT_RE，均为大小写不敏感 RegExp。

## Invariants
文件无任何 import；消费方不得再各自复制私有正则副本。