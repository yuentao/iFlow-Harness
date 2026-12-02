## Responsibility
统一吞错助手，向 `SwallowLogger` 写入带 `tag` 的错误描述，不向外抛出异常。

## Coupled files
无已索引耦合文件。

## Contract
导出 `SwallowLogger` 接口与 `swallow` 函数；调用 `log.warn` 输出 `[tag] 错误描述`。

## Invariants
`describeError` 解析任意 thrown 值；`swallow` 与日志通道损坏时均不抛出异常。