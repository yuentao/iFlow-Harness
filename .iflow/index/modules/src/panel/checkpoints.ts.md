## Responsibility
扩展宿主侧影子 Git 检查点管理器，为每个会话维护独立裸仓库以捕获和重写工作区轮次快照。

## Coupled files
由 `src/panel/checkpoint-service.ts` 调用；仅依赖 Node 内置模块与外部 `git` 命令。

## Contract
导出 `CheckpointLog` 与 `CheckpointManager`，通过 `--git-dir` 与 `--work-tree` 捕获及重写快照。

## Invariants
不触碰用户 `.git`；所有 `git` 调用异步执行并设 10s 超时与 `windowsHide`，超文件数上限则禁用会话。