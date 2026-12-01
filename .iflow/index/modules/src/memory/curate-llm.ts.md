## Responsibility
L2 语义合并纯逻辑：构建提示词、解析模型建议、校验并转动作。

## Coupled files
`shared/memory-curate.js`、`shared/json-extract.js`。

## Contract
导出 MergeSuggestion、MergeParseResult、MAX_MERGE_FACTS、buildMergePrompt、parseMergeResponse、suggestionsToActions。

## Invariants
keep/absorb 必须逐字存在于输入事实；失败只进 rejected，不抛错。