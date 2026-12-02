## Responsibility
`runMaintenance` 的去重、写回、冲突、事件日志与超预算行为的测试。

## Coupled files
`src/memory/maintenance.ts`, `src/memory/files.ts`, `shared/memory-curate.ts`, `shared/messages.ts`

## Contract
假 deps 覆盖 `listFiles/readFile/writeFile`；断言 `MaintenanceConflictError`、`events.ndjson` 与备份目录。

## Invariants
临时目录在 `afterAll` 清理。夹具使用 `## iFlow Added Memories` 标记。
