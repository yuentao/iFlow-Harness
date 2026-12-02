## Responsibility
真实 git 集成测试：合并安全、中间态检测、worktree 创建与 node_modules 链接写穿透防护。

## Coupled files
`src/panel/worktree.ts`

## Contract
导入 `createWorktree`、`detectInProgress`、`ensureSuperIsolationIgnored`、`mergeBranch`、`previewMerge`、`probeGitRepo`、`superBranchName`；文件级放宽超时 60000ms。

## Invariants
不存在的分支合并返回失败。中间态（如 REVERT_HEAD）被 `detectInProgress` 识别。worktree 的 node_modules 链接不写穿透到外部目标。