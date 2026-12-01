## Responsibility
把原始错误文本归类为结构化下一步建议，供错误提示条展示。

## Coupled files
shared/error-patterns.ts、shared/messages.ts。

## Contract
导出 classifyErrorAdvice(message: string): ErrorAdviceUi | null。

## Invariants
优先级：CLI 缺失 > 溢出/限流 > 认证/模型 > 网络；无法识别返回 null；正则只取自 shared/error-patterns.ts。