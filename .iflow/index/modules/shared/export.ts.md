# 模块 shared/export.ts

- 路径: shared/export.ts
- 符号数: 3

## Responsibility

- 由源文件 `shared/export.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ./messages.js (shared/export.ts:11)
- ./redact.js (shared/export.ts:12)

## Contract

### 关键导出

- transcriptToJson | function | export function transcriptToJson(args: {
- transcriptToMarkdown | function | export function transcriptToMarkdown(args: {
- unifiedFromOldNew | function | export function unifiedFromOldNew(path: string, oldText: string, newText: string): string {

### 显著依赖

- ./messages.js | shared/export.ts:11
- ./redact.js | shared/export.ts:12

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/export.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
