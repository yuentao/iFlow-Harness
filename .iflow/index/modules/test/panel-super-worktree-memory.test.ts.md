## Responsibility
验证 `src/panel/worktree.ts` 的工作树落点选择：外部兄弟目录优先，不安全时回退全局目录 per-repo 子树。

## Coupled files
- `src/panel/worktree.ts`

## Contract
纯路径计算测试 `resolveSuperWorktreeRoot`、`homeSuperWorktreeRoot`、`isSuperWorktreeRootSafeAt`、`sanitizeWorktreeName`、`worktreePathFor`。

## Invariants
回退落点不在主仓内；祖先链 AGENTS.md/IFLOW.md 检查在 CLI 遍历范围内终止；`probeGitRepo` 对非 git 目录返回非仓库。