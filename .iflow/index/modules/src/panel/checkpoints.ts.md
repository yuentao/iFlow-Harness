## Responsibility
M3 P0-1 影子 git 检查点管理器：每会话一个裸仓，`--git-dir` + `--work-tree` 隔离用户 `.git`。

## Coupled files
由 `src/panel/checkpoint-service.ts` 驱动；使用 `node:child_process` 的 `execFile`、`node:crypto` 的 `createHash`。

## Contract
导出 `CheckpointLog` 与 `CheckpointManager`。捕获为 `add -A` → `write-tree` → `commit-tree`，sha 为唯一真值。

## Invariants
每次 git 调用异步带超时与 `windowsHide`（`GIT_TIMEOUT_MS`）。超限或 git 缺失则整会话禁用检查点。