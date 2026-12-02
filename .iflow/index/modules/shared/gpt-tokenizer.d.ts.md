## Responsibility
`gpt-tokenizer` v4 无自带类型的环境模块声明，仅覆盖默认 o200k_base 编码的计数用途。

## Coupled files
（无已确认引用方）

## Contract
声明 `encode`、`decode`、`countTokens`、`isWithinTokenLimit` 四个导出签名。

## Invariants
仅声明使用到的 token 计数 API，不承诺未使用的编码或选项。
