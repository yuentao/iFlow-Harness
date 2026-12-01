## Responsibility
负责 Super 会话归档、恢复状态分类与子代理转录快照的持久化读写与清理。

## Coupled files
大纲仅见 node:crypto，其余导入路径被截断。

## Contract
导出会话归档与转录快照异步读写删除函数、classifySuperRecovery 及相关类型。

## Invariants
ARCHIVE_VERSION 为 1，诊断事件上限 200 条、文本限 500 字符，写入追踪缓存限 64 项。