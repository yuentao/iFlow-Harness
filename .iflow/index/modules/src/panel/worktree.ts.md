## Responsibility
管理 Git worktree 的创建、依赖预置、提交、合并、状态检查与清理。

## Coupled files
输入未列出可确认的耦合文件路径。

## Contract
导出 WORKTREE_CREATE_TIMEOUT_MS、SUPER_BRANCH_PREFIX、createWorktree、commitWorktree、inspectWorktreeState 等。

## Invariants
创建超时为 120000 ms；分支名前缀为 iflow/super/；名称经 sanitizeWorktreeName 处理。