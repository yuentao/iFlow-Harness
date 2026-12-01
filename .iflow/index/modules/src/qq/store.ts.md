## Responsibility
QQ 任务记录持久化、索引重建与清理。

## Coupled files
摘要未确认可引用的其它仓库相对耦合路径。

## Contract
导出 `QqTaskStore`、`QqTaskRecord`、`QqTaskIndexEntry`、`DEFAULT_TERMINAL_STATUSES`、`qqTaskFileName`。

## Invariants
使用原子写入；索引版本为 1；任务文件名清理并哈希；写操作串行化。