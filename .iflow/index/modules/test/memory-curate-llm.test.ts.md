## Responsibility
校验 `src/memory/curate-llm` 的合并提示词构建、响应解析与动作映射。

## Coupled files
`prompts/memory-curate.md`。

## Contract
事实按 1..N 编号插入 `{{facts}}`；缺占位符抛错；空列表填 `(none)`。

## Invariants
`$&`、`$1` 不被当作替换模式；纯字符串 fixture，不调真实模型。