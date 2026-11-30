# 模块 shared/swallow.ts

- 路径: shared/swallow.ts
- 符号数: 2

## Responsibility

- 由源文件 `shared/swallow.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- shared/swallow.ts

## Contract

### 关键导出

- SwallowLogger | interface | export interface SwallowLogger {
- swallow | function | export function swallow(log: SwallowLogger, tag: string, err: unknown): void {

### 显著依赖

- (none)

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/swallow.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
