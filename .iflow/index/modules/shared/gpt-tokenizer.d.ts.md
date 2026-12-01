# 模块 shared/gpt-tokenizer.d.ts

- 路径: shared/gpt-tokenizer.d.ts
- 符号数: 4

## Responsibility

- 由源文件 `shared/gpt-tokenizer.d.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- shared/gpt-tokenizer.d.ts

## Contract

### 关键导出

- countTokens | function | export function countTokens(text: string): number;
- decode | function | export function decode(tokens: number[]): string;
- encode | function | export function encode(text: string, allowedSpecial?: string[]): number[];
- isWithinTokenLimit | function | export function isWithinTokenLimit(text: string, limit: number): boolean | undefined;

### 显著依赖

- (none)

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/gpt-tokenizer.d.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
