## Responsibility
把原始错误消息分类为结构化下一步建议，供错误提示使用。

## Coupled files
`shared/error-patterns.js`、`shared/messages.ts`

## Contract
导出 `classifyErrorAdvice(message): ErrorAdviceUi | null`；未知错误返回 `null`。

## Invariants
优先级为 CLI 缺失、溢出/限流、鉴权/模型、网络；仅做文本启发式，不给出错误建议。