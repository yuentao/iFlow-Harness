## Responsibility
测试 `shared/error-advice` 的错误分类与设置页跳转建议。
## Coupled files
`shared/error-advice`。
## Contract
classifyErrorAdvice 返回 cli、auth、model、network、rateLimit、overflow 或 null。
## Invariants
无法识别时返回 null，不猜测；overflow/rateLimit 优先于通用分类。