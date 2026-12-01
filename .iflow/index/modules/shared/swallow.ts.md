## Responsibility
统一吞错助手，把 best-effort 失败写入 output channel，绝不抛出。
## Coupled files
无确认的仓库内依赖；调用方提供 SwallowLogger。
## Contract
导出 SwallowLogger 与 swallow(log, tag, err)。
## Invariants
日志通道损坏时保持沉默；describeError 提取真实错误描述。