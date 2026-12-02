## Responsibility
覆盖超级 worktree 落点解析：外部兄弟目录安全时优先，否则回退全局目录 per-repo 子树，避免双份注入记忆文件。

## Coupled files
`src/panel/worktree.js`。

## Contract
导入 `resolveSuperWorktreeRoot`、`externalSuperWorktreeRoot`、`homeSuperWorktreeRoot`、`isSuperWorktreeRootSafeAt`、`sanitizeWorktreeName`、`worktreePathFor`、`superRepoKey`、`probeGitRepo`。

## Invariants
回退落点不在主仓内；祖先链遍历到全局目录即终止；`sanitizeWorktreeName` 截断超长名。