## Responsibility
提供 best-effort 路径统一吞错助手，将失败写入 output channel 且不抛出。
## Coupled files
未提供仓库内导入依赖。
## Contract
导出 `SwallowLogger` 与 `swallow(log, tag, err)`；后者调用 `log.warn`。
## Invariants
`swallow` 绝不抛出；日志通道异常时保持沉默。