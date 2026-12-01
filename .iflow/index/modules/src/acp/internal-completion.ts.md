# 模块 src/acp/internal-completion.ts

- 路径: src/acp/internal-completion.ts
- 符号数: 6

## Responsibility

- 由源文件 `src/acp/internal-completion.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/url.js (src/acp/internal-completion.ts:28)
- ./complete.js (src/acp/internal-completion.ts:26)
- ./models-query.js (src/acp/internal-completion.ts:27)

## Contract

### 关键导出

- DISABLE_THINKING_EXTRA_BODY | const | export const DISABLE_THINKING_EXTRA_BODY: Record<string, unknown> = {
- InternalCompletion | type | export type InternalCompletion = (
- InternalCompletionCallOptions | interface | export interface InternalCompletionCallOptions {
- InternalCompletionOptions | interface | export interface InternalCompletionOptions {
- THINKING_DISABLED_EXTRA_BODY | const | export const THINKING_DISABLED_EXTRA_BODY: Record<string, unknown> = {
- createInternalCompletion | function | export function createInternalCompletion(

### 显著依赖

- ../../shared/url.js | src/acp/internal-completion.ts:28
- ./complete.js | src/acp/internal-completion.ts:26
- ./models-query.js | src/acp/internal-completion.ts:27

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/acp/internal-completion.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
