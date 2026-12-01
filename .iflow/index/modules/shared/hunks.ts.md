# 模块 shared/hunks.ts

- 路径: shared/hunks.ts
- 符号数: 5

## Responsibility

- 由源文件 `shared/hunks.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ./messages.js (shared/hunks.ts:18)

## Contract

### 关键导出

- DiffOp | interface | export interface DiffOp {
- HUNK_MAX | const | export const HUNK_MAX = 200;
- computeHunks | function | export function computeHunks(oldText: string, newText: string): DiffHunkUi[] | null {
- diffRows | function | export function diffRows(oldLines: string[], newLines: string[]): DiffOp[] {
- replayHunks | function | export function replayHunks(oldText: string, newText: string, hunks: readonly DiffHunkUi[], keep: readonly boolean[])...

### 显著依赖

- ./messages.js | shared/hunks.ts:18

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/hunks.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
