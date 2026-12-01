# 模块 src/panel/snapshot-builder.ts

- 路径: src/panel/snapshot-builder.ts
- 符号数: 3

## Responsibility

- 由源文件 `src/panel/snapshot-builder.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/messages.js (src/panel/snapshot-builder.ts:10)

## Contract

### 关键导出

- SnapshotBuilderInput | interface | export interface SnapshotBuilderInput {
- SnapshotBuilderResult | interface | export interface SnapshotBuilderResult {
- buildSnapshotMessage | function | export function buildSnapshotMessage(input: SnapshotBuilderInput): SnapshotBuilderResult {

### 显著依赖

- ../../shared/messages.js | src/panel/snapshot-builder.ts:10

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/panel/snapshot-builder.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
