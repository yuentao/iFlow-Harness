## Responsibility
管理 `iflow/super/` 隔离 worktree 路径解析、Git 仓库探测、依赖链接预置、创建提交与状态检查。

## Coupled files
当前大纲未包含导入路径，无法确认外部耦合文件（已在 incomplete 中记录）。

## Contract
导出 `createWorktree`、`commitWorktree`、`discardFailedWorktree`、`presetWorktreeDependencies` 与路径解析函数。

## Invariants
创建超时 `WORKTREE_CREATE_TIMEOUT_MS` 为 120_000ms，分支前缀为 `iflow/super/`，依赖目录名固定 `node_modules`。