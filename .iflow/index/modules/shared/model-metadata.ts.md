# 模块 shared/model-metadata.ts

- 路径: shared/model-metadata.ts
- 符号数: 11

## Responsibility

- 由源文件 `shared/model-metadata.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../prompts/index.js (shared/model-metadata.ts:2)
- ./context-window.js (shared/model-metadata.ts:3)
- ./json-extract.js (shared/model-metadata.ts:1)
- ./messages.js (shared/model-metadata.ts:4)

## Contract

### 关键导出

- ExistingMetadata | interface | export interface ExistingMetadata {
- MODEL_METADATA_MAX_ENTRIES | const | export const MODEL_METADATA_MAX_ENTRIES = 80;
- MODEL_METADATA_MAX_MODEL_IDS | const | export const MODEL_METADATA_MAX_MODEL_IDS = 60;
- MODEL_METADATA_MAX_QUERIES | const | export const MODEL_METADATA_MAX_QUERIES = 30;
- MetadataAdditions | interface | export interface MetadataAdditions {
- MetadataSource | interface | export interface MetadataSource {
- ModelMetadataEntry | interface | export interface ModelMetadataEntry {
- buildMetadataQueries | function | export function buildMetadataQueries(modelIds: readonly string[]): string[] {
- buildModelMetadataPrompt | function | export function buildModelMetadataPrompt(
- parseModelMetadata | function | export function parseModelMetadata(
- planMetadataAdditions | function | export function planMetadataAdditions(

### 显著依赖

- ../prompts/index.js | shared/model-metadata.ts:2
- ./context-window.js | shared/model-metadata.ts:3
- ./json-extract.js | shared/model-metadata.ts:1
- ./messages.js | shared/model-metadata.ts:4

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/model-metadata.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
