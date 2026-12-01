# 模块 shared/url.ts

- 路径: shared/url.ts
- 符号数: 3

## Responsibility

- 由源文件 `shared/url.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- shared/url.ts

## Contract

### 关键导出

- ensureHttpScheme | function | export function ensureHttpScheme(value: string): string {
- normalizeBaseUrl | function | export function normalizeBaseUrl(value: string): string {
- withPathSuffix | function | export function withPathSuffix(value: string, suffix: string): string {

### 显著依赖

- (none)

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/url.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
