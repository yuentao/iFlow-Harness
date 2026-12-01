# 模块 src/memory/curate-llm.ts

- 路径: src/memory/curate-llm.ts
- 符号数: 8

## Responsibility

- 由源文件 `src/memory/curate-llm.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/json-extract.js (src/memory/curate-llm.ts:2)
- ../../shared/memory-curate.js (src/memory/curate-llm.ts:1)

## Contract

### 关键导出

- MAX_MERGE_FACTS | const | export const MAX_MERGE_FACTS = 40;
- MergeParseResult | interface | export interface MergeParseResult {
- MergeSuggestion | interface | export interface MergeSuggestion {
- RejectedMerge | interface | export interface RejectedMerge {
- buildMergePrompt | function | export function buildMergePrompt(template: string, facts: readonly string[]): string {
- chunkFacts | function | export function chunkFacts(facts: readonly string[], size: number = MAX_MERGE_FACTS): string[][] {
- parseMergeResponse | function | export function parseMergeResponse(raw: string, facts: readonly string[]): MergeParseResult {
- suggestionsToActions | function | export function suggestionsToActions(

### 显著依赖

- ../../shared/json-extract.js | src/memory/curate-llm.ts:2
- ../../shared/memory-curate.js | src/memory/curate-llm.ts:1

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/memory/curate-llm.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
