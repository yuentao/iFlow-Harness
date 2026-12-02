# test/qq-store.test.ts

## Responsibility
QqTaskStore 读写测试。覆盖 saveTask/loadTask、索引同步、rebuildIndex、events.ndjson 追加、saveBindings、pruneTasks。

## Coupled files
`src/qq/store.ts`, `shared/qq-task.ts`, `vitest.config.ts`

## Contract
mkdtempSync 创建临时目录。测试文件级超时设为 30000ms。

## Invariants
索引只读不扫任务文件。裁剪跳过 TERMINAL_STATUSES（DEFAULT_TERMINAL_STATUSES）。
