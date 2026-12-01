## Responsibility
覆盖 QqTaskStore 的任务读写、索引维护、事件日志、绑定保存、过期清理与重建。
## Coupled files
src/qq/store.js；shared/qq-task.js。
## Contract
使用临时目录创建 store，验证 saveTask、loadTask、listTasks、rebuildIndex、pruneTasks、saveBindings。
## Invariants
索引只读不扫任务文件；事件写入 events.ndjson；pruneTasks(30) 删除旧任务；原子写盘用例超时放宽到 30000ms。