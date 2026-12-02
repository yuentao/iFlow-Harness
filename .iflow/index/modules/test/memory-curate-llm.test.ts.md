## Responsibility
纯字符串 fixture 单元测试 `src/memory/curate-llm.js` 的提示词构建、JSON 解析、动作转换与分块。

## Coupled files
`src/memory/curate-llm.js`
`prompts/memory-curate.md`

## Contract
覆盖 `buildMergePrompt`、`parseMergeResponse`、`suggestionsToActions`、`chunkFacts`、`MAX_MERGE_FACTS`。

## Invariants
模板缺少 `{{facts}}` 时抛错。空事实列表插入 `(none)` 占位。`$&`、`$1` 不被当作替换模式。不调真实模型、不碰临时目录。