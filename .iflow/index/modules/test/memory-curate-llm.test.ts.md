## Responsibility
覆盖 `curate-llm` 的合并提示词构建、响应解析、动作转换与分块常量。

## Coupled files
`src/memory/curate-llm.js`、`prompts/memory-curate.md`。

## Contract
`buildMergePrompt` 插入编号事实；`parseMergeResponse` 容错解析并拒绝非法合并。

## Invariants
模板必须含 `{{facts}}`；事实中的 `$&`、`$1` 按字面量保留；`MAX_MERGE_FACTS` 控制分块。