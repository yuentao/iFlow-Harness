## Responsibility
基于纯文本正则将已字符串化的错误消息分类为结构化下一步建议，未匹配返回 null。

## Coupled files
`shared/error-patterns.ts`、`src/acp/jsonrpc.ts`

## Contract
导出 classifyErrorAdvice(message: string): ErrorAdviceUi | null。

## Invariants
匹配优先级为 CLI 缺失 > 上下文溢出/限流 > 鉴权/模型不可用 > 网络；未知错误返回 null。