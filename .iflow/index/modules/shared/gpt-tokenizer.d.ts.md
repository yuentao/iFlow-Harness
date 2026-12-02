## Responsibility
为缺少类型定义的 gpt-tokenizer v4 提供环境模块类型声明。

## Coupled files
无仓库内文件依赖；仅声明第三方包 gpt-tokenizer。

## Contract
声明 encode、decode、countTokens 与 isWithinTokenLimit 函数签名。

## Invariants
仅包含 TypeScript 环境声明，无运行时代码，默认对应 o200k_base 编码计数。