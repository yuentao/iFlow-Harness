## Responsibility
持久化 super 会话归档与子任务 transcript，并做清洗、指纹、恢复分类。

## Coupled files
未从摘录确认外部耦合路径。

## Contract
导出归档/transcript 的读写删、superSessionsDir、sanitizeSuperArchiveRecord、classifySuperRecovery。

## Invariants
归档版本为 1；诊断条数与文本长度有上限；写入跟踪有 pending/lastWritten。