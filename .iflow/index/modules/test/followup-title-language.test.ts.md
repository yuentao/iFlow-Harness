## Responsibility
验证会话标题语言跟随 locale，覆盖提示词约束、生成后校验、一次重试与回退。
## Coupled files
覆盖标题模板、会话标签与 turn-followup 生成/重试/回退链路。
## Contract
断言 zh-cn/zh-tw 固定中文与字数规则；其它 locale 固定语言；校验失败后重试一次并回退。
## Invariants
标题语言只由 locale 决定；不再从请求文本推断语言；回退使用 `clampSessionLabel`；无效生成触发一次重试。