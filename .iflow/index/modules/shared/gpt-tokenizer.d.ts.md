## Responsibility
为无类型声明的 `gpt-tokenizer` 提供环境模块声明。

## Coupled files
无本地耦合文件；声明外部模块 `gpt-tokenizer`。

## Contract
导出 `encode`、`decode`、`countTokens`、`isWithinTokenLimit` 签名。

## Invariants
仅覆盖默认 `o200k_base` 编码的计数用途。