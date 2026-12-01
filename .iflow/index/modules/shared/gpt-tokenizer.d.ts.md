## Responsibility
为无类型声明的 `gpt-tokenizer` 提供环境模块声明，仅覆盖 token 计数接口。

## Coupled files
被需要 token 计数的模块消费；摘录未列具体文件。

## Contract
声明 `encode`、`decode`、`countTokens`、`isWithinTokenLimit`。

## Invariants
仅声明 `o200k_base` 默认编码所需 API；无运行时代码。