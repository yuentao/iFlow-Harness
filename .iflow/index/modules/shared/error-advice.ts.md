# shared/error-advice.ts

## Responsibility
把原始错误消息转成结构化下一步建议，用于错误 toast。

## Coupled files

## Contract
- `classifyErrorAdvice(message)`: 返回 `ErrorAdviceUi` 或 `null`。
- 优先级：CLI 缺失 → 溢出/限流（自动恢复失败） → 鉴权/模型 → 网络。

## Invariants
- 溢出/限流正则来自单一来源 ``，供 `src/acp/jsonrpc.ts` 共用。
