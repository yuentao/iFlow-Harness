## Responsibility
验证 `QqTaskStore` 的任务读写、索引维护、事件日志、绑定保存与清理。

## Coupled files
依赖 `../src/qq/store.js`、`../shared/qq-task.js`、Node `fs`/`os`/`path`、`vitest`。

## Contract
覆盖 `saveTask`、`loadTask`、`listTasks`、`rebuildIndex`、`saveBindings`、`pruneTasks`。

## Invariants
索引与任务文件同步；原子写盘；按终态集合与时间清理；文件级超时 30000ms。