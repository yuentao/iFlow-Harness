## Responsibility
用例覆盖 QqTaskStore 的任务读写、索引维护、索引重建、绑定保存、事件日志与清理。

## Coupled files
src/qq/store.ts
shared/qq-task.ts

## Contract
saveTask 与 loadTask 原样往返。index.json 只读不扫任务文件。rebuildIndex、pruneTasks(30)、events.ndjson 追加均可断言。

## Invariants
索引文件含 version 与 tasks。终态取自 TERMINAL_STATUSES 与 DEFAULT_TERMINAL_STATUSES。本文件超时放宽至 30000ms。