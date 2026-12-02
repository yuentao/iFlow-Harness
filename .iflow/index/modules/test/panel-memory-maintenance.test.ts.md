## Responsibility
覆盖记忆整理接入层，驱动 panel 导出的 deps、空闲判定与跨窗口锁适配器及 MaintenanceScheduler。

## Coupled files
`src/panel/panel.ts`、`src/memory/maintenance-scheduler.ts`、`src/memory/maintenance.ts`

## Contract
用假 deps 与假时钟运行 runNow、锁 TTL 和空闲判定；验证 curateMemoryNow 回复发布 memoryCurated。

## Invariants
测试只使用系统临时目录，不读写真实 ~/.iflow；MaintenanceScheduler 通过跨窗口锁避免并发运行。