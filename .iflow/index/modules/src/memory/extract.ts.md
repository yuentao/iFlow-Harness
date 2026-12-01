# 模块 src/memory/extract.ts

- 路径: src/memory/extract.ts
- 符号数: 4

## Responsibility

- 由源文件 `src/memory/extract.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/memory-format.js (src/memory/extract.ts:2)
- ../../shared/messages.js (src/memory/extract.ts:1)
- ./files.js (src/memory/extract.ts:3)

## Contract

### 关键导出

- ExtractLimits | interface | export interface ExtractLimits {
- ParseCandidateOptions | interface | export interface ParseCandidateOptions extends ExtractLimits {
- buildExtractionConversation | function | export function buildExtractionConversation(
- parseCandidates | function | export function parseCandidates(raw: string, options: ParseCandidateOptions = {}): MemoryCandidateUi[] {

### 显著依赖

- ../../shared/memory-format.js | src/memory/extract.ts:2
- ../../shared/messages.js | src/memory/extract.ts:1
- ./files.js | src/memory/extract.ts:3

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/memory/extract.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
