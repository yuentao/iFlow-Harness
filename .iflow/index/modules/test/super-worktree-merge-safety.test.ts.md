## Responsibility
测试 worktree 合并安全与创建时的忽略规则。

## Coupled files

## Contract
覆盖 `detectInProgress`、`mergeBranch`、`previewMerge`、`probeGitRepo`、`createWorktree`、`ensureSuperIsolationIgnored`。

## Invariants
中间态可检测；预览不执行合并；`node_modules` 链接不写入工作树；隔离路径记入 `exclude`。