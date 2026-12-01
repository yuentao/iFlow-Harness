## Responsibility
覆盖 QQ 面板宿主适配层 createQqServiceHost 的派发、等待、取消、合并、丢弃、解绑与交付。

## Coupled files

## Contract
使用假端口记录 spawn/wait/cancel/merge/discard/note/deliver/pending/unbind；断言超时、缺失摘要与权限决策。

## Invariants
不触磁盘/进程；QQ_DEFAULT_SETTLE_TIMEOUT_MS、QQ_MISSING_SUMMARY_TEXT、QqSettleTimeoutError 语义保持。