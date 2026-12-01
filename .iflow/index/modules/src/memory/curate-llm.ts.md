## Responsibility
提供 L2 记忆语义合并的提示词构建、响应解析、严格校验与动作转换纯函数。

## Coupled files
shared/memory-curate.ts, shared/json-extract.ts, prompts/memory-curate.md, src/acp/complete.ts

## Contract
导出 buildMergePrompt、parseMergeResponse、suggestionsToActions、chunkFacts 与 MAX_MERGE_FACTS。

## Invariants
零 I/O 纯逻辑；keep 与 absorb 须逐字匹配输入事实且无交集，无效建议进 rejected。