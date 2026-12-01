## Responsibility
把已字符串化的原始错误消息分类为结构化下一步建议，供错误提示使用。

## Coupled files
- shared/error-patterns.ts — 溢出与限流正则的单一来源。
- shared/messages.ts — ErrorAdviceUi 类型来源。

## Contract
导出 classifyErrorAdvice(message): ErrorAdviceUi | null。

## Invariants
匹配优先级为内核缺失、溢出/限流、鉴权/模型、网络；未知错误返回 null，不给错误建议。
