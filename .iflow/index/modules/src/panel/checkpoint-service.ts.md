## Responsibility
从 `src/panel/panel.ts` 拆出的轮次级工作区检查点服务，负责快照捕获、保留裁剪、索引持久化与恢复确认。

## Coupled files
依赖 `src/panel/checkpoints.ts` 与 `shared/messages.ts`；由 `src/panel/panel.ts` 注入依赖。

## Contract
导出 `CheckpointServiceDeps` 与 `CheckpointService`，管理 `checkpoints/` 下的会话快照与索引。

## Invariants
严禁导入 `src/panel/panel.ts`；索引落盘通过进程临时文件原子重命名并串行排队执行。