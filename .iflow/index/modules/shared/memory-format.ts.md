# 模块 shared/memory-format.ts

- 路径: shared/memory-format.ts
- 符号数: 7

## Responsibility

- 由源文件 `shared/memory-format.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- shared/memory-format.ts

## Contract

### 关键导出

- ARCHIVED_MARKER | const | export const ARCHIVED_MARKER = "## Archived Memories";
- FENCE_LINE | const | export const FENCE_LINE = /^\s*(`{3,}|~{3,})/;
- FenceState | interface | export interface FenceState {
- advanceFence | function | export function advanceFence(state: FenceState, line: string): boolean {
- appendArchivedSection | function | export function appendArchivedSection(content: string, facts: readonly string[]): string {
- createFenceState | function | export function createFenceState(): FenceState {
- normalizeFact | function | export function normalizeFact(text: string): string {

### 显著依赖

- (none)

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/memory-format.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
