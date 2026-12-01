## Responsibility
为无 TypeScript 类型的 gpt-tokenizer v4 提供环境模块声明。

## Coupled files
shared/memory-curate.ts。

## Contract
声明 encode、decode、countTokens、isWithinTokenLimit 四个函数。

## Invariants
只覆盖默认 o200k_base 编码的 token 计数用法。