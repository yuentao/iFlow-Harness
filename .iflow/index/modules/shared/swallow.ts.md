## Responsibility
统一吞错助手：把 best-effort 路径上的失败写入 output channel，绝不抛出。导出 `swallow` 与 `SwallowLogger`。

## Coupled files
`shared/turn-changes.ts`

## Contract
`swallow(log, tag, err)` 调用 `log.warn` 并附带 tag 与真实错误描述。日志通道抛错时保持沉默。

## Invariants
吞错路径上的二次异常不得向外传播。描述错误时优先取 `Error.message`/`name`。
