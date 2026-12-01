# 模块 src/qq/translate.ts

- 路径: src/qq/translate.ts
- 符号数: 2

## Responsibility

- 由源文件 `src/qq/translate.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- src/qq/translate.ts

## Contract

### 关键导出

- QqTranslate | type | export type QqTranslate = (message: string, ...args: unknown[]) => string;
- identityTranslate | const | export const identityTranslate: QqTranslate = (message, ...args) => {

### 显著依赖

- (none)

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/qq/translate.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
